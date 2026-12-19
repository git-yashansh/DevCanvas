import {it,expect} from "vitest";
import {validate,newItem,emptyDesign} from "./design-model";

it("derives custom route parameters and preserves different methods",()=>{
  const route={...newItem("endpoints"),summary:"Read",path:"/orders/{id}"};
  const data=validate("api_spec",{endpoints:[route,{...route,method:"POST"}]});
  expect(data.endpoints[0].pathParams[0].name).toBe("id");
  expect(route.pathParams).toEqual([]);
  expect(()=>validate("api_spec",{endpoints:[route,{...route,path:"/orders/{orderId}"}]})).toThrow(/distinct/);
});
it("rejects invalid API definitions",()=>{
  const route={...newItem("endpoints"),summary:"Read",path:"bad path"};
  expect(()=>validate("api_spec",{endpoints:[route]})).toThrow(/path/);
  expect(()=>validate("api_spec",{endpoints:[{...route,path:"/orders",responses:[null]}]})).toThrow(/JSON/);
});
it("checks service connections",()=>{
  const api={...newItem("services"),name:"API"};
  const db={...newItem("services"),name:"DB"};
  const data={services:[api,db],connections:[{from:api.id,to:db.id}]};
  expect(validate("architecture",data)).toEqual(data);
  expect(()=>validate("architecture",{...data,services:[api]})).toThrow(/services/);
});
it("rebuilds SQL and detects dangling relations",()=>{
  const users={...newItem("tables"),name:"users"};
  const posts={...newItem("tables"),name:"posts"};
  posts.columns.push({...newItem("columns"),type:"uuid",name:"author"});
  const schema={...emptyDesign("database_schema"),tables:[users,posts],relations:[{from:posts.id,fromColumn:"author",to:users.id,toColumn:"id",type:"one-to-many"}]};
  expect(validate("database_schema",schema).sql).toContain('FOREIGN KEY ("author") REFERENCES "users" ("id")');
  posts.columns.pop();
  expect(()=>validate("database_schema",schema)).toThrow(/relationships/);
});
