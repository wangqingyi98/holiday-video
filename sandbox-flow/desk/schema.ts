import { sqliteTable, text, integer, index, uniqueIndex } from "drizzle-orm/sqlite-core";

// Store the final print files atomically with the test delivery. Keep these
// bytes separate from list queries, order history and customer-facing JSON.
export const orders = sqliteTable("desk_orders", {
  id: text("id").primaryKey(),
  owner: text("owner").notNull(),
  request: text("request").notNull(),
  state: text("state").notNull(),
  version: integer("version").notNull(),
  created: integer("created").notNull(),
  due: integer("due").notNull(),
  purge: integer("purge").notNull(),
  record: text("record").notNull(),
  documents: text("documents")
}, t => [
  uniqueIndex("desk_once").on(t.owner, t.request),
  index("desk_list").on(t.owner, t.created),
  index("desk_due").on(t.owner, t.state, t.due),
  index("desk_cleanup").on(t.owner,t.purge)
]);
