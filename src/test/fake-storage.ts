/**
 * In-memory stand-in for `supabase.storage`, covering upload (no upsert) and getPublicUrl.
 * An existing path fails like the real API: statusCode "409", "The resource already exists".
 */
export function fakeStorage(baseUrl = "https://storage.test/public") {
  const files = new Map<
    string,
    { bucket: string; body: Uint8Array; contentType?: string }
  >();
  let failWith: string | null = null;

  const storage = {
    from(bucket: string) {
      return {
        async upload(
          path: string,
          body: Uint8Array,
          options?: { contentType?: string; upsert?: boolean },
        ) {
          if (failWith)
            return {
              data: null,
              error: { message: failWith, statusCode: "500" },
            };
          const key = `${bucket}/${path}`;
          if (files.has(key) && !options?.upsert) {
            return {
              data: null,
              error: {
                message: "The resource already exists",
                statusCode: "409",
              },
            };
          }
          files.set(key, { bucket, body, contentType: options?.contentType });
          return { data: { path }, error: null };
        },
        getPublicUrl(path: string) {
          return { data: { publicUrl: `${baseUrl}/${bucket}/${path}` } };
        },
      };
    },
  };

  return {
    storage,
    files,
    failNext(message: string) {
      failWith = message;
    },
  };
}
