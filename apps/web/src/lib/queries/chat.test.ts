import { QueryClient, type MutationOptions } from "@tanstack/react-query";
import { expect, it, vi } from "vitest";
import { chatKeys, useDeleteChatMessages } from "./chat";
import { projectKeys, useDeleteProject } from "./projects";
vi.mock("@/lib/auth-context", () => ({useAuth: () => ({})}));

const db = vi.hoisted(() => ({ eq: vi.fn(), from: vi.fn() }));
vi.mock("@/lib/supabase", () => ({ supabase: { from: db.from } }));
vi.mock("@tanstack/react-query", async importOriginal => ({
  ...await importOriginal<typeof import("@tanstack/react-query")>(),
  useQueryClient: () => client,
  useMutation: (options: MutationOptions<void, Error, string>) =>
    client.getMutationCache().build(client, options),
}));
const client = new QueryClient();

it.each([true,false])("updates history only after confirmed project deletion: %s", async success => {
  client.clear();
  const single = vi.fn().mockResolvedValue({error: success ? null : new Error("denied")});
  const eq = vi.fn(() => ({select: () => ({single})}));
  db.from.mockReturnValue({delete: () => ({eq})});
  const projects = [{id:"one"},{id:"two"}];
  client.setQueryData(projectKeys.list(),projects);
  client.setQueryData(chatKeys.messages("one",false),"project");
  client.setQueryData(chatKeys.messages("one",true),"general");
  const mutation = useDeleteProject() as unknown as {execute(id:string):Promise<void>};
  if (success) await mutation.execute("one");
  else await expect(mutation.execute("one")).rejects.toThrow("denied");
  expect(db.from).toHaveBeenLastCalledWith("projects");
  expect(eq).toHaveBeenCalledWith("id","one");
  expect(client.getQueryData(projectKeys.list())).toEqual(success ? projects.slice(1) : projects);
  expect(client.getQueryData(chatKeys.messages("one",false))).toBe(success ? undefined : "project");
  expect(client.getQueryData(chatKeys.messages("one",true))).toBe("general");
});

it.each([true,false])("keeps unrelated history intact when delete succeeds=%s", async success => {
  client.clear();
  db.from.mockReturnValue({delete: () => ({eq: db.eq})});
  db.eq.mockResolvedValue({error: success ? null : new Error("offline")});
  const rows = [{thread_id:"one"},{thread_id:"two"}];
  client.setQueryData(["threads"],rows);
  client.setQueryData(chatKeys.messages("one",true),"original");
  client.setQueryData(chatKeys.messages("one",false),"project");
  const mutation = useDeleteChatMessages(true) as unknown as {execute(id:string):Promise<void>};
  if (success) await mutation.execute("one");
  else await expect(mutation.execute("one")).rejects.toThrow("offline");
  expect(db.from).toHaveBeenCalledWith("general_messages");
  expect(db.eq).toHaveBeenCalledWith("thread_id","one");
  expect(client.getQueryData(["threads"])).toEqual(success ? rows.slice(1) : rows);
  expect(client.getQueryData(chatKeys.messages("one",true))).toEqual(success ? {pages:[{items:[]}],pageParams:[null]} : "original");
  expect(client.getQueryData(chatKeys.messages("one",false))).toBe("project");
});
