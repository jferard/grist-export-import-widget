/// <reference path="../src/grist.d.ts" />
import {expect, mockFn, mockObject} from 'earl';
import {ArchiveCreator, ArchiveImporterFactory, defaultExpImpParameters} from "../src/exp_imp";
import {openZip} from "web-jszipp";

describe("ArchiveImporter", function () {
    it("Builds an archive importer", async function () {
        // arrange
        const docApi = mockObject<grist.GristDocAPI>({
            listTables: mockFn().resolvesTo(["_Meta", "Table0"]),
            fetchTable: mockFn(async (tableId): Promise<grist.TableData> => {
                if (tableId === "_grist_Tables") {
                    return Promise.resolve({id: [1, 2], tableId: ["_Meta", "Table0"], summarySourceTable: [0, 0]});
                }
                if (tableId === "_grist_Tables_column") {
                    return Promise.resolve({
                        id: [1, 3, 5, 7, 9, 11],
                        colId: ["TemplateId", "Version", "A", "B"],
                        parentId: [1, 1, 2, 2],
                        type: ["Text", "Text", "Number", "Text"],
                        isFormula: [false, false, true, false],
                        formula: ["", "", "=1", ""]
                    })
                }
                throw Error(tableId);
            }),
            getAccessToken: mockFn(async (): Promise<grist.AccessTokenResult> => Promise.resolve({
                token: "_token_", baseUrl: "", ttlMsecs: 1000
            }))
        });

        // act
        const importer = await new ArchiveImporterFactory().create(docApi, defaultExpImpParameters);

        // assert
        expect(importer.inspectResult.summaryTablesIds).toEqual([]);
        expect(importer.inspectResult.colInfoByColIdByTableId).toEqual(
            new Map([
                ["_Meta", new Map([
                    ["TemplateId", {
                        colType: "Text",
                        hasTriggerFormula: false,
                        isFormula: false,
                    }],
                    ["Version", {
                        colType: "Text",
                        hasTriggerFormula: false,
                        isFormula: false,
                    }]
                ])
                ],
                ["Table0", new Map([
                    ["A", {
                        colType: "Number",
                        hasTriggerFormula: false,
                        isFormula: true,
                    }],
                    ["B", {
                        colType: "Text",
                        hasTriggerFormula: false,
                        isFormula: false,
                    }]
                ])
                ]]
            )
        );
    });
});