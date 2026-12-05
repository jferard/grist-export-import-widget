import {expect, mockFn, mockObject} from 'earl';
import {ArchiveExporter, defaultExpImpParameters} from "../src/exp_imp";

describe("ArchiveExporter", function () {
    const originalDocument = globalThis.document;
    const originalCreateObjectURL = URL.createObjectURL;
    const originalRevokeObjectURL = URL.revokeObjectURL;

    afterEach(function () {
        globalThis.document = originalDocument;
        URL.createObjectURL = originalCreateObjectURL;
        URL.revokeObjectURL = originalRevokeObjectURL;
    });

    it("Triggers a file download with the suggested name", async function () {
        // arrange
        const anchor = {
            href: "",
            download: "",
            click: mockFn().returns(undefined),
        } as unknown as HTMLAnchorElement;

        const appendChild = mockFn().returns(anchor);
        const removeChild = mockFn().returns(anchor);

        globalThis.document = mockObject<Document>({
            createElement: mockFn().returns(anchor),
            body: mockObject<HTMLElement>({appendChild, removeChild}),
        });

        URL.createObjectURL = mockFn().returns("blob:mock-url");
        URL.revokeObjectURL = mockFn().returns(undefined);

        const parameters = {
            ...defaultExpImpParameters,
            getArchiveName: () => "test_archive.zip",
        };
        const exporter = new ArchiveExporter(parameters);
        const blob = new Blob(["zip-bytes"]);

        // act
        await exporter.exportArchive(blob);

        // assert
        expect(anchor.href).toEqual("blob:mock-url");
        expect(anchor.download).toEqual("test_archive.zip");
        expect(anchor.click).toHaveBeenCalledTimes(1);
        expect(appendChild).toHaveBeenCalledWith(anchor);
        expect(removeChild).toHaveBeenCalledWith(anchor);
        expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:mock-url");
    });
});
