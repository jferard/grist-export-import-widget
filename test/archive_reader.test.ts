/// <reference path="../src/grist.d.ts" />
import {expect, mockFn, mockObject} from 'earl';
import {ArchiveCreator, ArchiveReader, defaultExpImpParameters} from "../src/exp_imp";
import {openZip, ZipWriter} from "web-jszipp";

describe("ArchiveReader", function () {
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
            path: `table/_Meta.json`,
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
        console.log(zipContent);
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