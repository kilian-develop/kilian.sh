import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakePostsDb } from "@/test/fake-posts-db";

const createClient = vi.fn();
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: () => createClient(),
}));

const { getPostForPreview, getDraftSummaries } = await import("./preview");

function client({ user = true, admin = true } = {}) {
  const db = fakePostsDb([
    {
      slug: "d1",
      title: "초안1",
      status: "draft",
      updated_at: "2026-12-01T00:00:00Z",
    },
    {
      slug: "d2",
      title: "초안2",
      status: "draft",
      updated_at: "2026-12-05T00:00:00Z",
    },
    { slug: "p1", title: "공개", status: "published" },
    { slug: "about", title: "소개", status: "draft" },
  ]);
  return {
    ...db.client,
    auth: {
      getUser: async () => ({ data: { user: user ? { id: "u" } : null } }),
    },
    rpc: async () => ({ data: admin, error: null }),
  };
}

beforeEach(() => createClient.mockReset());

describe("getPostForPreview", () => {
  it("returns a draft to the admin", async () => {
    createClient.mockResolvedValue(client());
    const r = await getPostForPreview("d1");
    expect(r).toMatchObject({
      status: "ok",
      post: { slug: "d1", status: "draft" },
    });
  });

  it("returns published posts too", async () => {
    createClient.mockResolvedValue(client());
    expect(await getPostForPreview("p1")).toMatchObject({
      status: "ok",
      post: { status: "published" },
    });
  });

  it("asks a visitor to log in and refuses non-admins", async () => {
    createClient.mockResolvedValue(client({ user: false }));
    expect(await getPostForPreview("d1")).toEqual({ status: "login" });
    createClient.mockResolvedValue(client({ admin: false }));
    expect(await getPostForPreview("d1")).toEqual({ status: "forbidden" });
  });

  it("is missing for unknown slugs, the About page, or no Supabase", async () => {
    createClient.mockResolvedValue(client());
    expect(await getPostForPreview("nope")).toEqual({ status: "missing" });
    expect(await getPostForPreview("about")).toEqual({ status: "missing" });
    createClient.mockResolvedValue(null);
    expect(await getPostForPreview("d1")).toEqual({ status: "missing" });
  });
});

describe("getDraftSummaries", () => {
  it("lists drafts without the About page, last edited first", async () => {
    createClient.mockResolvedValue(client());
    const drafts = await getDraftSummaries();
    expect(drafts.map((d) => d.slug)).toEqual(["d2", "d1"]);
  });
});
