import { expect } from 'earl';
import {Archive} from "../src/exp_imp";

describe("Archive", function () {
    describe("renameTable", function () {
        let archive = {} as Archive;

        beforeEach(function () {
            const tableByd = new Map<string, any>([
                ["Table0", "t0"], ["Table1", "t1"], ["Table2", "t2"], ["Table3", "t3"]
            ]);
            const attachmentDataById = new Map<number, any>([
                [4, "a0"], [5, "a1"]
            ]);
            archive = new Archive(tableByd, attachmentDataById, "_Meta");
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
            expect(new Set<string>(archive.tablesIds)).toEqual(new Set<string>([
                "Table0",
                "Table2",
                "Table3",
            ]));
            expect(archive.tableById.get("Table2")).toEqual("t1");
        });
    });
});