/// <reference path="../src/grist.d.ts" />
import {expect, mockFn, MockFunction, mockObject} from 'earl';
import {
    Archive,
    ArchiveImporter,
    ArchiveImporterFactory,
    defaultExpImpParameters,
    ExpImpParameters,
    Output
} from "../src/exp_imp";
import sinon from 'sinon';
import {META_TABLE, TOKEN} from "./tests_helper";

describe("ArchiveImporterFactory", function () {
    it("Builds an archive importer", async function () {
        // arrange
        const docApi = mockObject<grist.GristDocAPI>({
            listTables: mockFn().resolvesTo(["Meta", "Table0"]),
            fetchTable: mockFn(async (tableId): Promise<grist.TableData> => {
                if (tableId === "_grist_Tables") {
                    return Promise.resolve({id: [1, 2], tableId: ["Meta", "Table0"], summarySourceTable: [0, 0]});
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
            getAccessToken: mockFn(async (): Promise<grist.AccessTokenResult> => Promise.resolve(TOKEN))
        });

        // act
        const importer = await new ArchiveImporterFactory().create(docApi, defaultExpImpParameters);

        // assert
        expect(importer.inspectResult.summaryTablesIds).toEqual([]);
        expect(importer.inspectResult.colInfoByColIdByTableId).toEqual(
            new Map([
                ["Meta", new Map([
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

    it("Builds an archive importer (with summary tables and trigger formulas)", async function () {
        // arrange
        const docApi = mockObject<grist.GristDocAPI>({
            listTables: mockFn().resolvesTo(["Meta", "Table0", "Summary0"]),
            fetchTable: mockFn(async (tableId): Promise<grist.TableData> => {
                if (tableId === "_grist_Tables") {
                    return {
                        id: [1, 2, 3],
                        tableId: ["Meta", "Table0", "Summary0"],
                        summarySourceTable: [0, 0, 2],
                    };
                }
                if (tableId === "_grist_Tables_column") {
                    return {
                        id: [1, 2, 3, 4, 5],
                        colId: ["TemplateId", "Version", "A", "B", "UpdatedAt"],
                        parentId: [1, 1, 2, 2, 2],
                        type: ["Text", "Text", "Number", "Text", "DateTime"],
                        isFormula: [false, false, true, false, false],
                        formula: ["", "", "=1", "", "NOW()"],
                    };
                }
                throw Error(tableId);
            }),
            getAccessToken: mockFn().resolvesTo(TOKEN),
        });

        // act
        const importer = await new ArchiveImporterFactory().create(docApi, defaultExpImpParameters);

        // assert
        expect(importer.inspectResult.summaryTablesIds).toEqual(["Summary0"]);
        expect(importer.inspectResult.colInfoByColIdByTableId).toEqual(
            new Map([
                [
                    "Meta",
                    new Map([
                        ["TemplateId", {colType: "Text", hasTriggerFormula: false, isFormula: false}],
                        ["Version", {colType: "Text", hasTriggerFormula: false, isFormula: false}],
                    ]),
                ],
                [
                    "Table0",
                    new Map([
                        ["A", {colType: "Number", hasTriggerFormula: false, isFormula: true}],
                        ["B", {colType: "Text", hasTriggerFormula: false, isFormula: false}],
                        ["UpdatedAt", {colType: "DateTime", hasTriggerFormula: true, isFormula: false}],
                    ]),
                ],
            ])
        );
    });
});

describe("ArchiveImporter", function () {
    function createMockOutput(): Output {
        return mockObject<Output>({
            begin: mockFn().returns(undefined),
            next: mockFn().returns(undefined),
            err: mockFn().returns(undefined),
            end: mockFn().returns(undefined),
        });
    }

    function createParams(overrides: Partial<ExpImpParameters> = {}): ExpImpParameters {
        return {
            ...defaultExpImpParameters,
            output: createMockOutput(),
            translate: (key: string, vars?: any) => (vars ? `${key}:${JSON.stringify(vars)}` : key),
            ...overrides,
        };
    }

    function createDocApi(
        applyUserActionsMock: MockFunction<Parameters<(...args: any) => any>, ReturnType<(...args: any) => any>>
    ): grist.GristDocAPI {
        return mockObject<grist.GristDocAPI>({
            fetchTable: mockFn(async (tableId: string): Promise<grist.TableData> => {
                if (tableId === "Meta") {
                    return META_TABLE;
                }
                throw Error(tableId);
            }),
            applyUserActions: applyUserActionsMock,
        });
    }

    afterEach(function () {
        sinon.restore();
    });

    it("Gets current TemplateId and Version", async function () {
        const docApi = mockObject<grist.GristDocAPI>({
            fetchTable: mockFn().resolvesTo(META_TABLE),
        });

        const importer = new ArchiveImporter(
            docApi,
            {colInfoByColIdByTableId: new Map(), summaryTablesIds: []},
            TOKEN,
            createParams()
        );

        expect(await importer.getCurTemplateId()).toEqual("MyTool");
        expect(await importer.getCurVersion()).toEqual("1.0");
    });

    it("Runs lifecycle hooks (before, prepareArchive, after) in order", async function () {
        // arrange
        const callOrder: (string|[string, ...any])[] = [];
        const before = mockFn(async (_docApi: grist.GristDocAPI) => { callOrder.push("before"); });
        const prepareArchive = mockFn(async () => { callOrder.push("prepareArchive"); });
        const after = mockFn(async (_docApi: grist.GristDocAPI) => { callOrder.push("after"); });

        const applyUserActionsMock = mockFn(async (actions, _options?) => {
            callOrder.push(["write", actions]);
            let retValues: number[];
            if (actions.lenth > 0 && actions[0][0] == "BulkAddRecords") {
                retValues = [1];
            } else {
                retValues = [];
            }
            return {
                actionNum: 1,
                actionHash: "_hash_",
                retValues: retValues,
                isModification: true
            }
        });

        const docApi = createDocApi(applyUserActionsMock);
        const archive = new Archive(
            new Map<string, grist.TableData>([["Meta", META_TABLE], ["Table0", {id: [1], A: [1], B: ["foo"]}]]),
            new Map<number, any>(),
            "Meta"
        );

        const inspectResult = {
            summaryTablesIds: [],
            colInfoByColIdByTableId: new Map([
                [
                    "Table0", new Map([["A", { colType: "Text", isFormula: false, hasTriggerFormula: false}]])
                ]
            ]),
        };

        const importer = new ArchiveImporter(
            docApi, inspectResult, TOKEN, createParams({before, prepareArchive, after})
        );

        // act
        await importer.importArchive(archive);

        // assert
        expect(before).toHaveBeenCalledWith(docApi);
        expect(prepareArchive).toHaveBeenCalledTimes(1);
        expect(after).toHaveBeenCalledWith(docApi);
        expect(callOrder).toEqual([
            "before",
            "prepareArchive",
            ["write", []],
            ["write", [["BulkAddRecord", "Table0", [null], {A: [1]}]]],
            ["write", []],
            ["write", []],
            "after"
        ]);
    });

    it("Remaps Ref and RefList columns to newly inserted record IDs in a second pass", async function () {
        // arrange
        const applyUserActionsMock = mockFn()
            .resolvesToOnce({retValues: []}) // truncate
            .resolvesToOnce({retValues: [[100, 110], [200, 201]]}) // add: Target old id 5 -> 100, 999 -> 110; Source -> 200, 201
            .resolvesToOnce({retValues: []}) // refs
            .resolvesToOnce({retValues: []}); // triggers

        const docApi = createDocApi(applyUserActionsMock);

        const archive = new Archive(
            new Map<string, any>([
                ["Meta", META_TABLE],
                ["Target", {id: [5, 999], A: ["foo", "bar"]}],
                ["Source", {
                        id: [1, 2],
                        TargetRef: [5, null],
                        TargetList: [["L", 5, 999], null],
                    },
                ],
            ]),
            new Map(),
            "Meta"
        );

        const inspectResult = {
            summaryTablesIds: [],
            colInfoByColIdByTableId: new Map([
                ["Target", new Map([["A", {colType: "Text", isFormula: false, hasTriggerFormula: false}]])],
                ["Source", new Map([
                    ["TargetRef", {colType: "Ref:Target", isFormula: false, hasTriggerFormula: false}],
                    ["TargetList", {colType: "RefList:Target", isFormula: false, hasTriggerFormula: false}],
                ])],
            ]),
        };

        const importer = new ArchiveImporter(
            docApi, inspectResult, TOKEN, createParams({})
        );

        // act
        await importer.importArchive(archive);

        // assert
        expect(applyUserActionsMock).toHaveBeenNthCalledWith(3, [[
                "BulkUpdateRecord", "Source", [200, 201],
                    { TargetRef: [100, null], TargetList: [["L", 100, 110], null] }
        ]]);
    });

    it("Updates trigger formula columns in a final pass after record creation", async function () {
        // arrange
        const applyUserActionsMock = mockFn()
            .resolvesToOnce({retValues: []}) // truncate
            .resolvesToOnce({retValues: [[200, 201]]}) // add
            .resolvesToOnce({retValues: []}) // refs
            .resolvesToOnce({retValues: []}); // triggers
        const docApi = createDocApi(applyUserActionsMock);

        const archive = new Archive(
            new Map<string, any>([
                ["Meta", META_TABLE],
                ["Table0", {id: [1, 2], A: ["foo", "bar"], B: ["trigger1", "trigger2"]}],
            ]),
            new Map(),
            "Meta"
        );

        const inspectResult = {
            summaryTablesIds: [],
            colInfoByColIdByTableId: new Map([
                ["Table0", new Map([
                    ["A", {colType: "Text", isFormula: false, hasTriggerFormula: false}],
                    ["B", {colType: "Text", isFormula: false, hasTriggerFormula: true}],
                ])],
            ]),
        };

        const importer = new ArchiveImporter(
            docApi, inspectResult, TOKEN, createParams({})
        );

        // act
        await importer.importArchive(archive);

        // assert
        expect(applyUserActionsMock).toHaveBeenNthCalledWith(2, [
            ["BulkAddRecord", "Table0", [null, null], {A: ["foo", "bar"], B: [null, null]}],
        ]);
        expect(applyUserActionsMock).toHaveBeenNthCalledWith(4, [
            ["BulkUpdateRecord", "Table0", [200, 201], {B: ["trigger1", "trigger2"]}],
        ]);
    });

    describe("ArchiveImporter.importArchive", function () {
        it("Logs an error when overwriting a table referenced by an non-overwritten table", async function () {
            // arrange
            const output = mockObject<Output>({
                begin: mockFn().returns(undefined),
                next: mockFn().returns(undefined),
                err: mockFn().returns(undefined),
                end: mockFn().returns(undefined),
            });

            const docApi = mockObject<grist.GristDocAPI>({
                getAccessToken: mockFn().resolvesTo(TOKEN),
                fetchTable: mockFn(async (tableId): Promise<grist.TableData> => {
                    if (tableId === "Meta") { return META_TABLE; }
                    if (tableId === "Target") { return {id: [10, 20]}; }
                    if (tableId === "_grist_Tables") {
                        return {
                            id: [1, 2, 3],
                            tableId: ["Meta", "Target", "Source"],
                            summarySourceTable: [0, 0],
                        };
                    }
                    if (tableId === "_grist_Tables_column") {
                        return {
                            id: [1, 2],
                            parentId: [3, 3],
                            colId: ["Name", "TargetRef"],
                            type: ["Text", "Ref:Target"],
                            isFormula: [false, false],
                            formula: ["", ""],
                        };
                    }
                    throw new Error(tableId);
                }),
                applyUserActions: mockFn().resolvesTo({retValues: [[100]]}),
            });

            const archive = new Archive(
                new Map<string, grist.TableData>([
                    ["Meta", META_TABLE],
                    ["Target", {id: [1], A: ["T0"]}],
                ]),
                new Map(),
                "Meta"
            );
            archive.forceOverwrite("Target");

            const parameters = {
                ...defaultExpImpParameters,
                output,
                translate: (key: string, vars?: any) => `${key}: ${vars?.text ?? ""}`,
            };

            // act
            const importer = await new ArchiveImporterFactory().create(docApi, parameters);
            await importer.importArchive(archive);

            // assert
            expect(output.err).toHaveBeenCalledWith("Following dependencies have been found: Source -> Target");
            expect(docApi.applyUserActions).toHaveBeenNthCalledWith(1, [
                ["BulkRemoveRecord", "Target", [10, 20]],
            ]);
        });
    });

    describe("ArchiveImporter.#uploadAttachments", function () {
        const originalFetch = globalThis.fetch;

        afterEach(function () {
            globalThis.fetch = originalFetch;
        });

        it("Uploads attachments and replaces old IDs with new IDs", async function () {
            // arrange
            const docApi = mockObject<grist.GristDocAPI>({
                getAccessToken: mockFn().resolvesTo(TOKEN),
                fetchTable: mockFn(async (tableId): Promise<grist.TableData> => {
                    if (tableId === "Meta") { return META_TABLE; }
                    if (tableId === "_grist_Tables") {
                        return {
                            id: [1, 2],
                            tableId: ["Meta", "Table0"],
                            summarySourceTable: [0, 0],
                        };
                    }
                    if (tableId === "_grist_Tables_column") {
                        return {
                            id: [1],
                            parentId: [2],
                            colId: ["Files"],
                            type: ["Attachments"],
                            isFormula: [false],
                            formula: [""],
                        };
                    }
                    throw new Error(tableId);
                }),
                applyUserActions: mockFn().resolvesTo({retValues: [[10]]}),
            });

            globalThis.fetch = mockFn(async (url, init) => {
                expect(url).toEqual("https://expimp.example/attachments?auth=_token_");
                expect(init?.method).toEqual("POST");
                expect(init?.body).toBeA(FormData);
                return new Response(JSON.stringify([99]), {status: 200});
            });

            const archive = new Archive(
                new Map<string, grist.TableData>([
                    ["Meta", META_TABLE],
                    ["Table0", {id: [1], Files: [["L", 42], null]}],
                ]),
                new Map([
                    [42, {name: "note.txt", type: "text/plain", bytes: new TextEncoder().encode("abc")}],
                ]),
                "Meta"
            );

            // act
            const importer = await new ArchiveImporterFactory().create(docApi, defaultExpImpParameters);
            await importer.importArchive(archive);

            // assert
            expect(globalThis.fetch).toHaveBeenCalledTimes(1);
            expect(docApi.applyUserActions).toHaveBeenNthCalledWith(2, [
                ["BulkAddRecord", "Table0", [null, null], {Files: [["L", 99], null]}],
            ]);
        });
    });
});