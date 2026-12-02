import { describe, expect, it, vi } from "vitest";
import { getCustomerColumns } from "./columns";

const createColumns = (canChangeType: boolean, canDelete: boolean) =>
  getCustomerColumns({
    canChangeType,
    canDelete,
    onEdit: vi.fn(),
    onDelete: vi.fn(),
    t: (key) => key,
  });

describe("customer management action columns", () => {
  it("omits mutation controls when the Admin has no customer action permissions", () => {
    const columns = createColumns(false, false);

    expect(columns.some((column) => column.id === "actions")).toBe(false);
  });

  it("shows the action column when either customer type or delete permission is granted", () => {
    expect(createColumns(true, false).some((column) => column.id === "actions")).toBe(true);
    expect(createColumns(false, true).some((column) => column.id === "actions")).toBe(true);
  });
});
