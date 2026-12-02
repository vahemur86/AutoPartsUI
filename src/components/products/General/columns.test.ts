import { describe, expect, it, vi } from "vitest";
import { getProductColumns } from "./columns";

const createColumns = (canEdit: boolean, canDelete: boolean) =>
  getProductColumns({
    brands: [],
    categories: [],
    unitTypes: [],
    boxSizes: [],
    canEdit,
    canDelete,
    onEdit: vi.fn(),
    onDelete: vi.fn(),
  });

describe("product catalog action columns", () => {
  it("omits mutation controls when the Admin has no product action permissions", () => {
    const columns = createColumns(false, false);

    expect(columns.some((column) => column.id === "actions")).toBe(false);
  });

  it("shows the action column when either edit or delete is granted", () => {
    expect(createColumns(true, false).some((column) => column.id === "actions")).toBe(true);
    expect(createColumns(false, true).some((column) => column.id === "actions")).toBe(true);
  });
});
