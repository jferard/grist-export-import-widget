/// <reference path="../src/grist.d.ts" />
import {expect, mockFn, mockObject} from 'earl';
import {ArchiveCreator, defaultExpImpParameters} from "../src/exp_imp";
import {openZip} from "web-jszipp";
import {META_TABLE, TOKEN} from "./tests_helper";


describe("ArchiveCreator.create", function () {
    it("Builds a ZIP file content", async function () {
        // arrange
        const docApi = mockObject<grist.GristDocAPI>({
            listTables: mockFn().resolvesTo(["Meta", "Table0"]),
            fetchTable: mockFn(async (tableId): Promise<grist.TableData> => {
                if (tableId === "Meta") {
                    return Promise.resolve({id: [1], TemplateId: ["MyTool"], Version: ["1.0"]})
                }
                if (tableId === "Table0") {
                    return Promise.resolve({id: [1, 2, 5, 4], A: [1, 2, 3, 4], B: ["foo", "bar", "baz", "qux"]})
                }
                if (tableId === "_grist_Tables") {
                    return Promise.resolve({id: [1, 2]})
                }
                if (tableId === "_grist_Tables_column") {
                    return Promise.resolve({id: [1, 3], parentId: [1, 2], type: ["Text", "Text"]})
                }
                if (tableId === "_grist_Attachments") {
                    return Promise.resolve({id: [1], fileName: ["foo.txt"]})
                }
                throw Error(tableId);
            }),
            getAccessToken: mockFn(async (): Promise<grist.AccessTokenResult> => Promise.resolve(TOKEN))
        });

        // act
        const creator = new ArchiveCreator(docApi, defaultExpImpParameters);
        let zipContent = await creator.create();

        // assert
        const zip = await openZip(zipContent);

        expect(zip.entries.map((e) => e.path)).toEqual([
            "table/Meta.json", "table/Table0.json"]);
        let metaTable = JSON.parse(await zip.get("table/Meta.json")?.text()!);
        expect(metaTable).toEqual({id: [1], TemplateId: ["MyTool"], Version: ["1.0"]});
        let table0 = JSON.parse(await zip.get("table/Table0.json")?.text()!);
        expect(table0).toEqual({id: [1, 2, 5, 4], A: [1, 2, 3, 4], B: ["foo", "bar", "baz", "qux"]});
    });

    describe("ArchiveCreator.create with attachments", function () {
        const originalFetch = globalThis.fetch;

        afterEach(function () {
            globalThis.fetch = originalFetch;
        });

        it("Includes attachments in the ZIP file", async function () {
            // arrange
            const docApi = mockObject<grist.GristDocAPI>({
                listTables: mockFn().resolvesTo(["Meta", "Table0"]),
                fetchTable: mockFn(async (tableId): Promise<grist.TableData> => {
                    if (tableId === "Meta") {
                        return META_TABLE;
                    }
                    if (tableId === "Table0") {
                        return {id: [1], AttCol: [["L", 42]]};
                    }
                    if (tableId === "_grist_Tables") {
                        return {id: [1, 2], tableId: ["Meta", "Table0"]};
                    }
                    if (tableId === "_grist_Tables_column") {
                        return {
                            id: [1, 2],
                            parentId: [1, 1, 2],
                            colId: ["TemplateId", "Version", "AttCol"],
                            type: ["Text", "Text", "Attachments"]
                        };
                    }
                    if (tableId === "_grist_Attachments") {
                        return {id: [42], fileName: ["hello.txt"]};
                    }
                    throw new Error(tableId);
                }),
                getAccessToken: mockFn().resolvesTo(TOKEN)
            });

            globalThis.fetch = mockFn(async (url) => {
                expect(url).toEqual("https://expimp.example/attachments/42/download?auth=_token_");
                return new Response(new Blob(["hello world"], {type: "text/plain"}), {status: 200});
            });

            // act
            const creator = new ArchiveCreator(docApi, defaultExpImpParameters);
            const zipContent = await creator.create();

            // assert
            const zip = await openZip(zipContent);
            expect(zip.entries.map((e) => e.path)).toEqual([
                "table/Meta.json",
                "table/Table0.json",
                "attachment/42/meta.json",
                "attachment/42/hello.txt"
            ]);

            const meta = JSON.parse(await zip.get("attachment/42/meta.json")?.text()!);
            expect(meta).toEqual({name: "hello.txt", type: "text/plain"});

            const fileText = await zip.get("attachment/42/hello.txt")?.text();
            expect(fileText).toEqual("hello world");
        });
    });
});