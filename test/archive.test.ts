/// <reference path="../src/grist.d.ts" />
import {expect, mockFn} from 'earl';
import {Archive} from "../src/exp_imp";
import {assertDefined, META_TABLE} from "./tests_helper";

describe("Archive", function () {
    describe("Meta", function () {
        let archive: Archive;

        beforeEach(function () {
            const tableById = new Map<string, grist.TableData>([
                ["Table0", {id:[1], A:["t0"]}],
                ["Table1", {id:[1], A:["t1"]}],
                ["Table2", {id:[1], A:["t2"]}],
                ["Table3", {id:[1], A:["t3"]}],
                ["Meta", META_TABLE]
            ]);
            const attachmentDataById = new Map<number, any>([
                [4, "a0"], [5, "a1"]
            ]);
            archive = new Archive(tableById, attachmentDataById, "Meta");
        });

        it("Returns the template id", function () {
            expect(archive.TemplateId).toEqual("MyTool");
        });

        it("Returns the version", function () {
            expect(archive.Version).toEqual("1.0");
        });

        it("Can't return the template id because Meta is not there", function () {
            archive.tableById.delete("Meta");
            expect(() => archive.TemplateId).toThrow(Error, "'Meta' table not found");
        });

        it("Can't return the template id because col is not there", function () {
            let metaTable = archive.tableById.get("Meta");
            assertDefined(metaTable);
            delete metaTable["TemplateId"];
            expect(() => archive.Version).toThrow(Error, "'Meta' table missing mandatory columns");
        });

        it("Can't return the version because Meta is not there", function () {
            archive.tableById.delete("Meta");
            expect(() => archive.Version).toThrow(Error, "'Meta' table not found");
        });

        it("Can't return the version because col is not there", function () {
            let metaTable = archive.tableById.get("Meta");
            assertDefined(metaTable);
            delete metaTable["Version"];
            expect(() => archive.Version).toThrow(Error, "'Meta' table missing mandatory columns");
        });
    });

    describe("Table ids and entries", function () {
        let archive: Archive;

        beforeEach(function () {
            const tableById = new Map<string, grist.TableData>([
                ["Table0", {id:[1], A:["t0"]}],
                ["Table1", {id:[1], A:["t1"]}],
                ["Table2", {id:[1], A:["t2"]}],
                ["Table3", {id:[1], A:["t3"]}],
                ["Meta", META_TABLE]
            ]);
            const attachmentDataById = new Map<number, any>([
                [4, "a0"], [5, "a1"]
            ]);
            archive = new Archive(tableById, attachmentDataById, "Meta");
        });

        it("Returns the table ids", function () {
            expect(Array.from(archive.tablesIds)).toEqual([
                "Table0", "Table1", "Table2", "Table3"
            ]);
        });

        it("Returns the table entries", function () {
            expect(Array.from(archive.tableEntries())).toEqual([
                ["Table0", {id:[1], A:["t0"]}],
                ["Table1", {id:[1], A:["t1"]}],
                ["Table2", {id:[1], A:["t2"]}],
                ["Table3", {id:[1], A:["t3"]}]
            ]);
        });
    });

    describe("filterRows", function () {
        let archive: Archive;
        let originalWarn: typeof console.warn;
        let warnMock: ReturnType<typeof mockFn>;

        beforeEach(function () {
            const tableById = new Map<string, grist.TableData>([
                ["Table0", {id: [1, 2, 5, 4], A: [1, 2, 3, 4], B: ["foo", "bar", "baz", "qux"]}],
                ["Meta", META_TABLE]
            ]);
            const attachmentDataById = new Map<number, any>([
                [4, "a0"], [5, "a1"]
            ]);
            archive = new Archive(tableById, attachmentDataById, "Meta");

            originalWarn = console.warn;
            warnMock = mockFn(() => {});
            console.warn = warnMock;
        });

        afterEach(() => {
            console.warn = originalWarn;
        });

        it("Filters the rows", function () {
            archive.filterRows("Table0", (row) => row.A as number % 2 === 0);
            expect(archive.tableById.get("Table0")).toEqual({ id: [ 2, 4 ], A: [ 2, 4 ], B: [ 'bar', 'qux' ] });
        });

        it("Warn if the table is undefined", function () {
            archive.filterRows("Table1", (row) => row.A as number % 2 === 0);
            expect(warnMock).toHaveBeenCalledWith("GrEI: Table 'Table1' not found");
        });

        it("Fail if the table has no id", function () {
            let table0 = archive.tableById.get("Table0");
            assertDefined(table0);
            // @ts-ignore
            delete table0["id"];
            expect(() => archive.filterRows("Table0", (row) => row.A as number % 2 === 0)).toThrow(TypeError);
        });
    });

    describe("mapRows", function () {
        let archive: Archive;
        let originalWarn: typeof console.warn;
        let warnMock: ReturnType<typeof mockFn>;

        beforeEach(function () {
            const tableById = new Map<string, grist.TableData>([
                ["Table0", {id: [1, 2], A: [10, 20]}],
                ["Meta", META_TABLE]
            ]);
            archive = new Archive(tableById, new Map(), "Meta");

            originalWarn = console.warn;
            warnMock = mockFn(() => {});
            console.warn = warnMock;
        });

        afterEach(() => {
            console.warn = originalWarn;
        });

        it("Maps the rows", function () {
            archive.mapRows("Table0", (row) => ({...row, A: (row.A as number) * 2}));
            expect(archive.tableById.get("Table0")).toEqual({id: [1, 2], A: [20, 40]});
        });

        it("Maps the rows without id", function () {
            expect(
                () => archive.mapRows("Table0",
                    (row) => ({ B: row.B, A: (row.A as number) * 2} as unknown as grist.RowRecord))
            ).toThrow(Error, "Key 'id' not found in A,B");
        });

        it("Warns if the table is undefined", function () {
            archive.mapRows("Unknown", (row) => row);
            expect(warnMock).toHaveBeenCalledWith("GrEI: Table 'Unknown' not found");
        });
    });

    describe("renameCols", function () {
        let archive: Archive;
        let originalWarn: typeof console.warn;
        let warnMock: ReturnType<typeof mockFn>;

        beforeEach(function () {
            const tableById = new Map<string, grist.TableData>([
                ["Table0", {id: [1, 2], A: ["x", "y"], B: [10, 20]}],
                ["Meta", META_TABLE]
            ]);
            archive = new Archive(tableById, new Map(), "Meta");

            originalWarn = console.warn;
            warnMock = mockFn(() => {});
            console.warn = warnMock;
        });

        afterEach(() => {
            console.warn = originalWarn;
        });

        it("Renames the specified columns", function () {
            archive.renameCols("Table0", {A: "NewA"});
            expect(archive.tableById.get("Table0")).toEqual({id: [1, 2], NewA: ["x", "y"], B: [10, 20]});
        });

        it("Overwrites a column", function () {
            archive.renameCols("Table0", {A: "B"});
            expect(archive.tableById.get("Table0")).toEqual({id: [1, 2], B: ["x", "y"]});
        });

        it("Swaps two columns", function () {
            archive.renameCols("Table0", {A: "B", B: "A"});
            expect(archive.tableById.get("Table0")).toEqual({id: [1, 2], B: ["x", "y"], A: [10, 20]});
        });

        it("Renames id column", function () {
            expect(
                () => archive.renameCols("Table0", {id: "C"})
            ).toThrow(Error, "Can't remove 'id' key");
        });

        it("Swaps id column", function () {
            archive.renameCols("Table0", {id: "B", B: "id"});
            expect(archive.tableById.get("Table0")).toEqual({id: [10, 20], A: ["x", "y"], B: [1, 2]});
        });

        it("Warns if the table is undefined", function () {
            archive.renameCols("Unknown", {A: "NewA"});
            expect(warnMock).toHaveBeenCalledWith("GrEI: Table 'Unknown' not found");
        });
    });

    describe("removeCols", function () {
        let archive: Archive;
        let originalWarn: typeof console.warn;
        let warnMock: ReturnType<typeof mockFn>;

        beforeEach(function () {
            const tableById = new Map<string, grist.TableData>([
                ["Table0", {id: [1, 2], A: ["x", "y"], B: [10, 20]}],
                ["Meta", META_TABLE]
            ]);
            archive = new Archive(tableById, new Map(), "Meta");

            originalWarn = console.warn;
            warnMock = mockFn(() => {});
            console.warn = warnMock;
        });

        afterEach(() => {
            console.warn = originalWarn;
        });

        it("Removes the specified columns", function () {
            archive.removeCols("Table0", ["B"]);
            expect(archive.tableById.get("Table0")).toEqual({id: [1, 2], A: ["x", "y"]});
        });

        it("Removes an undefined column", function () {
            archive.removeCols("Table0", ["E"]);
            expect(archive.tableById.get("Table0")).toEqual({id: [1, 2], A: ["x", "y"], B: [10, 20]});
        });

        it("Removes a column twice", function () {
            archive.removeCols("Table0", ["B", "B"]);
            expect(archive.tableById.get("Table0")).toEqual({id: [1, 2], A: ["x", "y"]});
        });

        it("Removes id column", function () {
            expect(() => archive.removeCols("Table0", ["id"])).toThrow(Error, "Can't remove 'id' column");
        });

        it("Warns if the table is undefined", function () {
            archive.removeCols("Unknown", ["B"]);
            expect(warnMock).toHaveBeenCalledWith("GrEI: Table 'Unknown' not found");
        });
    });

    describe("renameTable", function () {
        let archive: Archive;
        let originalWarn: typeof console.warn;
        let warnMock: ReturnType<typeof mockFn>;

        beforeEach(function () {
            const tableByd = new Map<string, grist.TableData>([
                ["Table0", {id:[1], A:["t0"]}],
                ["Table1", {id:[1], A:["t1"]}],
                ["Table2", {id:[1], A:["t2"]}],
                ["Table3", {id:[1], A:["t3"]}],
                ["Meta", META_TABLE]
            ]);
            const attachmentDataById = new Map<number, any>([
                [4, "a0"], [5, "a1"]
            ]);
            archive = new Archive(tableByd, attachmentDataById, "Meta");

            originalWarn = console.warn;
            warnMock = mockFn(() => {});
            console.warn = warnMock;
        });

        afterEach(() => {
            console.warn = originalWarn;
        });

        it("Should rename table", function () {
            archive.renameTable("Table0", "New Table0");

            expect(new Set<string>(archive.tablesIds)).toEqual(new Set<string>([
                "Table1",
                "Table2",
                "Table3",
                "New Table0",
            ]));
        });

        it("Should overwrite table", function () {
            archive.renameTable("Table1", "Table2");

            expect(warnMock).toHaveBeenCalledWith("GrEI: Table 'Table2' will be overwritten");
            expect(new Set<string>(archive.tablesIds)).toEqual(new Set<string>([
                "Table0",
                "Table2",
                "Table3",
            ]));
            expect(archive.tableById.get("Table2")).toEqual({id:[1], A:["t1"]});
        });

        it("Warn if the table is undefined", function () {
            archive.renameTable("Table10", "Table2");

            expect(warnMock).toHaveBeenCalledWith("GrEI: Table 'Table10' not found");
        });
    });

    describe("removeTable", function () {
        it("Removes the table", function () {
            const tableById = new Map<string, grist.TableData>([
                ["Table0", {id: [1], A: ["t0"]}],
                ["Table1", {id: [2], A: ["t1"]}],
                ["Meta", META_TABLE]
            ]);
            const archive = new Archive(tableById, new Map(), "Meta");

            archive.removeTable("Table0");
            expect(Array.from(archive.tablesIds)).toEqual(["Table1"]);
        });

        it("Removes the Meta table", function () {
            const tableById = new Map<string, grist.TableData>([
                ["Table0", {id: [1], A: ["t0"]}],
                ["Table1", {id: [2], A: ["t1"]}],
                ["MetaX", META_TABLE]
            ]);
            const archive = new Archive(tableById, new Map(), "MetaX");

            expect(
                () => archive.removeTable("MetaX")
            ).toThrow("Can't remove 'MetaX' table");
        });
    });

    describe("duplicateTable", function () {
        let archive: Archive;
        let originalWarn: typeof console.warn;
        let warnMock: ReturnType<typeof mockFn>;

        beforeEach(function () {
            const tableById = new Map<string, grist.TableData>([
                ["Table0", {id: [1], A: ["t0"]}],
                ["Table1", {id: [1], A: ["t1"]}],
                ["Meta", META_TABLE]
            ]);
            archive = new Archive(tableById, new Map(), "Meta");

            originalWarn = console.warn;
            warnMock = mockFn(() => {});
            console.warn = warnMock;
        });

        afterEach(() => {
            console.warn = originalWarn;
        });

        it("Duplicates the table with a deep copy", function () {
            archive.duplicateTable("Table0", "Table0Copy");

            let table0Copy = archive.tableById.get("Table0Copy");
            assertDefined(table0Copy);
            expect(table0Copy).toEqual({id: [1], A: ["t0"]});
            expect(table0Copy).not.toExactlyEqual(archive.tableById.get("Table0"));
        });

        it("Duplicates the table to itself", function () {
            archive.duplicateTable("Table0", "Table0");
            expect(archive.tableById.get("Table0")).toEqual({id: [1], A: ["t0"]});
            expect(warnMock).toHaveBeenCalledWith("GrEI: Table 'Table0' won't be duplicated");
        });

        it("Duplicates the table to an existing table", function () {
            archive.duplicateTable("Table0", "Table1");

            expect(Array.from(archive.tablesIds)).toEqual(["Table0", "Table1"]);
            let table1 = archive.tableById.get("Table1");
            assertDefined(table1);
            expect(table1).toEqual({id: [1], A: ["t0"]});
            expect(table1).not.toExactlyEqual(archive.tableById.get("Table0"));
        });

        it("Warns if the table is undefined", function () {
            archive.duplicateTable("Unknown", "Table0Copy");
            expect(warnMock).toHaveBeenCalledWith("GrEI: Table 'Unknown' not found");
        });
    });
});