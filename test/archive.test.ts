/// <reference path="../src/grist.d.ts" />
import { expect, mockFn } from 'earl';
import {Archive} from "../src/exp_imp";

function assertDefined<T>(value: T): asserts value is NonNullable<T> {
    expect(value).not.toEqual(undefined as T);
}

describe("Archive", function () {
    describe("Meta", function () {
        let archive: Archive;

        beforeEach(function () {
            const tableById = new Map<string, grist.TableData>([
                ["Table0", {id:[1], A:["t0"]}],
                ["Table1", {id:[1], A:["t1"]}],
                ["Table2", {id:[1], A:["t2"]}],
                ["Table3", {id:[1], A:["t3"]}],
                ["_Meta", {id: [1], TemplateId: ["MyTool"], Version: ["1.0"]}]
            ]);
            const attachmentDataById = new Map<number, any>([
                [4, "a0"], [5, "a1"]
            ]);
            archive = new Archive(tableById, attachmentDataById, "_Meta");
        });

        it("Returns the template id", function () {
            expect(archive.TemplateId).toEqual("MyTool");
        });

        it("Returns the version", function () {
            expect(archive.Version).toEqual("1.0");
        });

        it("Can't return the template id because _Meta is not there", function () {
            archive.tableById.delete("_Meta");
            expect(() => archive.TemplateId).toThrow(Error, "_Meta table not found");
        });

        it("Can't return the template id because col is not there", function () {
            let metaTable = archive.tableById.get("_Meta");
            assertDefined(metaTable);
            delete metaTable["TemplateId"];
            expect(() => archive.Version).toThrow(Error, "_Meta table missing mandatory columns");
        });

        it("Can't return the version because _Meta is not there", function () {
            archive.tableById.delete("_Meta");
            expect(() => archive.Version).toThrow(Error, "_Meta table not found");
        });

        it("Can't return the version because col is not there", function () {
            let metaTable = archive.tableById.get("_Meta");
            assertDefined(metaTable);
            delete metaTable["Version"];
            expect(() => archive.Version).toThrow(Error, "_Meta table missing mandatory columns");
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
                ["_Meta", {id:[1], TemplateId: ["MyTool"], Version: ["1.0"]}]
            ]);
            const attachmentDataById = new Map<number, any>([
                [4, "a0"], [5, "a1"]
            ]);
            archive = new Archive(tableById, attachmentDataById, "_Meta");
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
                ["_Meta", {id: [1], TemplateId: ["MyTool"], Version: ["1.0"]}]
            ]);
            const attachmentDataById = new Map<number, any>([
                [4, "a0"], [5, "a1"]
            ]);
            archive = new Archive(tableById, attachmentDataById, "_Meta");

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
                ["_Meta", {id: [1], TemplateId: ["MyTool"], Version: ["1.0"]}]
            ]);
            const attachmentDataById = new Map<number, any>([
                [4, "a0"], [5, "a1"]
            ]);
            archive = new Archive(tableByd, attachmentDataById, "_Meta");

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
});