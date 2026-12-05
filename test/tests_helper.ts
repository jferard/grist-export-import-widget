import {expect} from "earl";
import {ZipWriter} from "web-jszipp";

export function assertDefined<T>(value: T): asserts value is NonNullable<T> {
    expect(value).not.toEqual(undefined as T);
}

export function assertNonNull<T>(value: T): asserts value is NonNullable<T> {
    expect(value).not.toEqual(null as T);
}

export async function createZipFile(entries: {
    path: string;
    data: string | Uint8Array<ArrayBuffer>
}[], fileName: string = "archive.zip"): Promise<File> {
    const writer = new ZipWriter({outputAs: "blob"});
    for (const entry of entries) {
        await writer.add(entry);
    }
    const blob = await writer.close();
    return new File([blob], fileName, {type: "application/zip"});
}

export const META_TABLE = {id: [1], TemplateId: ["MyTool"], Version: ["1.0"]};

export const TOKEN = {
    token: "_token_", baseUrl: "https://expimp.example", ttlMsecs: 1000
};
