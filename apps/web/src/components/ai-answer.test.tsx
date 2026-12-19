import {renderToStaticMarkup} from "react-dom/server";
import {expect,it} from "vitest";
import {Answer} from "./ai-answer";
import {localReply,redirect,recent,answerBudget} from "../../../../supabase/functions/_shared/chat-policy";

it("renders emphasis, lists and code without showing raw bold markers",()=>{
  const html=renderToStaticMarkup(<Answer text={"**Next step**\n\n- Open Settings\n\n**unfinished\n\n`a ** b`\n\n```js\na ** b\n```"}/>);
  expect(html).toContain("<strong>Next step</strong>");
  expect(html).toContain("<li>Open Settings</li>");
  expect(html).not.toContain("**unfinished");
  expect(html.match(/a \*\* b/g)).toHaveLength(2);
});
it.each(["teach me linkedlist","Teach me linked lists","linked list kya hai?","tell me a joke","What is the capital of Spain?"])("redirects %s locally",question=>{
  expect(localReply(question)).toBe(redirect);
});
it.each(["How do I edit my project?", "Use a linked list in my app's undo history","Add an endpoint to my API","How do I export in DevCanvas?"])("allows %s",question=>{
  expect(localReply(question)).toBeNull();
});
it("keeps recent context and preserves the current request",()=>{
  const messages=Array.from({length:40},()=>({content:"test"}));
  expect(recent(messages)).toHaveLength(10);
  const long={content:"a".repeat(14000)};
  expect(recent([...messages,long])).toEqual([long]);
  expect(answerBudget("Where are settings?")).toBeLessThan(answerBudget("Review this code"));
});
