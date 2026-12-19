export const modules = {
  commerce: ["Commerce", "Manage product listings, orders and line items.", "products:name,price_cents#;orders:buyer_id>users,status;order_items:order_id>orders,product_id>products,quantity#,unit_price_cents#"],
  inventory: ["Inventory", "Track stock changes by warehouse and item.", "warehouses:name;stock_items:warehouse_id>warehouses,sku,quantity#;stock_movements:stock_item_id>stock_items,delta#"],
  billing: ["Billing", "Track invoices and payment provider references.", "invoices:user_id>users,amount_cents#,currency,status;payments:invoice_id>invoices,provider_reference!,status,amount_cents#"],
  booking: ["Reservations", "Allocate resources and record bookings.", "resources:name;time_slots:resource_id>resources,starts_at@,ends_at@;reservations:user_id>users,slot_id>time_slots!,status"],
  messaging: ["Messaging", "Persist conversations and deliver new messages.", "conversations:title;participants:conversation_id>conversations,user_id>users;messages:conversation_id>conversations,sender_id>users,body*"],
  media: ["Files & media", "Store object metadata separately from file contents.", "assets:owner_id>users,object_key!,content_type,byte_size#;asset_versions:asset_id>assets,version_number#,storage_key!"],
  publishing: ["Publishing", "Publish posts and organize discussions.", "posts:author_id>users,title,body*;comments:post_id>posts,author_id>users,body*;reactions:post_id>posts,user_id>users,kind"],
  learning: ["Learning", "Manage courses, lessons and student enrollment.", "courses:instructor_id>users,title;lessons:course_id>courses,title,position#;enrollments:course_id>courses,student_id>users,status;lesson_progress:lesson_id>lessons,student_id>users,progress_percent#"],
  projects: ["Project tracking", "Coordinate project ownership and task assignments.", "projects:owner_id>users,name;tasks:project_id>projects,assignee_id>users,title,status;task_comments:task_id>tasks,author_id>users,body*"],
  teams: ["Workspaces & roles", "Enforce workspace membership and role checks.", "workspaces:name;memberships:workspace_id>workspaces,user_id>users,role_name"],
  notifications: ["Notifications", "Queue delivery and record retry attempts.", "notifications:recipient_id>users,channel,body*,status;delivery_attempts:notification_id>notifications,outcome"],
  analytics: ["Analytics", "Capture events and aggregate reporting metrics.", "events:user_id>users,event_type,payload*;metric_samples:metric_name,metric_value#,recorded_at@"],
} as const;
export type Module = keyof typeof modules;
export const moduleKeys = Object.keys(modules) as Module[];
export type LocalDesign = {version:number; modules:Module[]; dialect:"postgresql"|"mysql"|"sqlite"};
export const validModule = (key:unknown):key is Module => typeof key === "string" && Object.hasOwn(modules,key);
