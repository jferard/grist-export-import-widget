import {expect, mockFn, mockObject} from "earl";
import {ConsoleOutput, defaultExpImpParameters, fixParameters, main, Output} from "../src/exp_imp";
import {META_TABLE, TOKEN} from "./tests_helper";

describe("Misc", function () {
    describe("ConsoleOutput", function () {
        let originalInfo: typeof console.info;
        let infoMock: ReturnType<typeof mockFn>;
        let originalError: typeof console.error;
        let errorMock: ReturnType<typeof mockFn>;

        beforeEach(function () {
            originalInfo = console.info;
            infoMock = mockFn(() => {});
            console.info = infoMock;

            originalError = console.error;
            errorMock = mockFn(() => {});
            console.error = errorMock;
        });

        afterEach(() => {
            console.info = originalInfo;
            console.error = originalError;
        });


        it("Writes on the console", function () {
            const output = new ConsoleOutput();
            output.begin("Title", "first info");
            output.next("second info");
            output.err("an error");
            output.end();
            expect(infoMock).toHaveBeenNthCalledWith(1,"GrEI: > begin output");
            expect(infoMock).toHaveBeenNthCalledWith(2,"GrEI: title: Title");
            expect(infoMock).toHaveBeenNthCalledWith(3,"GrEI: * info: first info");
            expect(infoMock).toHaveBeenNthCalledWith(4,"GrEI: * info: second info");
            expect(infoMock).toHaveBeenNthCalledWith(5,"GrEI: > end output");
            expect(errorMock).toHaveBeenNthCalledWith(1,"GrEI: !ERR: an error");
        });
    });

    describe("fixParameters", function () {
        it("Merges default parameters and loads locale translation", async function () {
            // act
            const params = await fixParameters({
                locale: "en",
                exportId: "custom-export",
                importOptions: {ignoreMeta: false},
            });

            // assert
            expect(params.exportId).toEqual("custom-export");
            expect(params.importId).toEqual(defaultExpImpParameters.importId);
            expect(params.importOptions).toEqual({
                ...defaultExpImpParameters.importOptions,
                ignoreMeta: false,
            });
            expect(params.translate).not.toEqual(defaultExpImpParameters.translate);
        });

        it("Falls back to defaultTranslate when locale is not found", async function () {
            // act
            const params = await fixParameters({locale: "unknown-locale"});

            // assert
            expect(params.translate).toEqual(defaultExpImpParameters.translate);
        });
    });

    describe("main", function () {
        const originalDocument = globalThis.document;
        const originalGrist = (globalThis as any).grist;

        afterEach(function () {
            globalThis.document = originalDocument;
            (globalThis as any).grist = originalGrist;
        });

        it("Wires export and import handlers to DOM elements", async function () {
            // arrange
            const exportBtn = {onclick: null as any} as unknown as HTMLElement;
            const importInput = {onchange: null as any} as unknown as HTMLInputElement;

            globalThis.document = mockObject<Document>({
                getElementById: mockFn((id: string) => {
                    if (id === "export") { return exportBtn; }
                    if (id === "import") { return importInput; }
                    return null;
                }),
            });

            const docApi = mockObject<grist.GristDocAPI>({
                listTables: mockFn().resolvesTo(["Meta"]),
                fetchTable: mockFn().resolvesTo(META_TABLE),
                getAccessToken: mockFn().resolvesTo(TOKEN),
            });
            (globalThis as any).grist = {docApi};

            const output = mockObject<Output>({
                begin: mockFn().returns(undefined),
                next: mockFn().returns(undefined),
                err: mockFn().returns(undefined),
                end: mockFn().returns(undefined),
            });

            // act
            await main({locale: "unknown-locale", output});

            // assert
            expect(typeof exportBtn.onclick).toEqual("function");
            expect(typeof importInput.onchange).toEqual("function");

            // verify import handler runs cleanly when no file is selected
            await importInput.onchange!({target: {files: []}} as unknown as Event);
            expect(output.begin).toHaveBeenCalledTimes(1);
            expect(output.end).toHaveBeenCalledTimes(1);
        });
    });
});
