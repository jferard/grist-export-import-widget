/// <reference path="../src/grist.d.ts" />
import {expect, mockFn} from 'earl';
import {ArchiveReader, defaultExpImpParameters} from "../src/exp_imp";
import {openZip, ZipWriter} from "web-jszipp";
import {assertNonNull, createZipFile} from "./tests_helper";


describe("ArchiveReader", function () {
    describe("ArchiveReader.readZip", function () {
        it("Is empty", async function () {
            // arrange
            const writer = new ZipWriter({outputAs: "blob"});
            const zipContent = await writer.close();
            const parameters = defaultExpImpParameters;

            // act
            const reader = new ArchiveReader(parameters);
            const archive = await reader.readZip(await openZip(zipContent));

            // assert
            expect(Array.from(archive.tablesIds)).toEqual([]);
            expect(archive.attachmentDataById).toEqual(new Map<number, any>());
        });

        it("Is not empty", async function () {
            // arrange
            const writer = new ZipWriter({outputAs: "blob"});
            await writer.add({
                path: `table/Meta.json`,
                data: JSON.stringify({id: [1], TemplateId: ["foo"], Version: ["1.0"]})
            });
            await writer.add({
                path: `table/Table0.json`,
                data: JSON.stringify({id: [1, 2, 5, 4], A: [1, 2, 3, 4], B: ["foo", "bar", "baz", "qux"]})
            });
            await writer.add({
                path: `attachment/1/meta.json`,
                data: JSON.stringify({
                    name: "bar.txt",
                    type: "text/plain",
                })
            });
            await writer.add({
                path: `attachment/1/bar.txt`,
                data: Buffer.from("baz", 'utf-8')
            });

            const zipContent = await writer.close();
            const parameters = defaultExpImpParameters;

            // act
            const reader = new ArchiveReader(parameters);
            const zip = await openZip(zipContent);
            const archive = await reader.readZip(zip);

            // assert
            expect(Array.from(archive.tablesIds)).toEqual(["Table0"]);
            expect(Array.from(archive.tableEntries())).toEqual([["Table0",
                    {
                        id: [1, 2, 5, 4,],
                        A: [1, 2, 3, 4,],
                        B: ["foo", "bar", "baz", "qux",]
                    }
                ]]
            );
        });
    });

    describe("ArchiveReader.readFromEvent", function () {
        it("Reads tables and attachments from a ZIP file event", async function () {
            // arrange
            const file = await createZipFile([
                {path: "table/Meta.json", data: JSON.stringify({id: [1], TemplateId: ["MyTool"], Version: ["1.0"]})},
                {path: "table/Table0.json", data: JSON.stringify({id: [1], A: ["hello"]})},
                {path: "attachment/42/meta.json", data: JSON.stringify({name: "doc.txt", type: "text/plain"})},
                {path: "attachment/42/doc.txt", data: new TextEncoder().encode("file content")},
            ]);
            const event = {target: {files: [file]}} as unknown as Event;
            const reader = new ArchiveReader(defaultExpImpParameters);

            // act
            const archive = await reader.readFromEvent(event);

            // assert
            assertNonNull(archive);
            expect(archive.TemplateId).toEqual("MyTool");
            expect(archive.tableById.get("Table0")).toEqual({id: [1], A: ["hello"]});
            expect(archive.attachmentDataById.get(42)).toEqual({
                name: "doc.txt",
                type: "text/plain",
                bytes: new TextEncoder().encode("file content"),
            });
        });

        it("Returns null when no file is selected", async function () {
            // arrange
            const event = {target: {files: []}} as unknown as Event;
            const reader = new ArchiveReader(defaultExpImpParameters);

            // act
            const archive = await reader.readFromEvent(event);

            // assert
            expect(archive).toEqual(null);
        });

        it("Calls importErr and returns null on an invalid ZIP file", async function () {
            // arrange
            const badFile = new File(["not a zip"], "bad.zip", {type: "application/zip"});
            const event = {target: {files: [badFile]}} as unknown as Event;
            const importErr = mockFn(() => {});
            const reader = new ArchiveReader({...defaultExpImpParameters, importErr});

            // act
            const archive = await reader.readFromEvent(event);

            // assert
            expect(archive).toEqual(null);
            expect(importErr).toHaveBeenCalledTimes(1);
        });
    });
});