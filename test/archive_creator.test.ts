/// <reference path="../src/grist.d.ts" />
import {expect, mockFn, mockObject} from 'earl';
import {ArchiveCreator, defaultExpImpParameters} from "../src/exp_imp";
import {openZip} from "web-jszipp";

const TOKEN = {
    token: "_token_", baseUrl: "https://expimp.example", ttlMsecs: 1000
};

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
});