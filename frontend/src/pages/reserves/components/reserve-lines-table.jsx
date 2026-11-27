import React, { useMemo, useState } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { SortAsc, SortDesc } from "lucide-react";
import { cn } from "@/lib/utils";

function isEmptyValue(value) {
  return value === null || value === undefined || value === "";
}

function compareValues(left, right) {
  const leftEmpty = isEmptyValue(left);
  const rightEmpty = isEmptyValue(right);

  if (leftEmpty && rightEmpty) return 0;
  if (leftEmpty) return 1;
  if (rightEmpty) return -1;

  if (left instanceof Date || right instanceof Date) {
    return new Date(left).getTime() - new Date(right).getTime();
  }

  if (typeof left === "number" && typeof right === "number") {
    return left - right;
  }

  return String(left).localeCompare(String(right), "fr", {
    sensitivity: "base",
    numeric: true,
  });
}

/**
 * Tableau triable (tri client) des réserves, utilisé dans la modale « Voir ».
 *
 * @param {{columns: object[], rows: object[], getRowKey?: Function, emptyMessage?: string}} props
 */
export function ReserveLinesTable({
  columns = [],
  rows = [],
  getRowKey,
  emptyMessage = "Aucune réserve.",
}) {
  const [sortConfig, setSortConfig] = useState({ key: null, direction: "asc" });

  const sortedRows = useMemo(() => {
    if (!sortConfig.key) {
      return rows;
    }

    const column = columns.find((entry) => entry.key === sortConfig.key);
    if (!column) {
      return rows;
    }

    const getValue = column.sortValue || ((row) => row[column.key]);
    const factor = sortConfig.direction === "asc" ? 1 : -1;

    return [...rows].sort(
      (left, right) => factor * compareValues(getValue(left), getValue(right)),
    );
  }, [columns, rows, sortConfig]);

  const toggleSort = (key) => {
    setSortConfig((previous) =>
      previous.key === key
        ? { key, direction: previous.direction === "asc" ? "desc" : "asc" }
        : { key, direction: "asc" },
    );
  };

  if (rows.length === 0) {
    return <p className="py-6 text-center text-sm text-muted-foreground">{emptyMessage}</p>;
  }

  return (
    <div className="overflow-x-auto rounded-md border">
      <Table className="w-full min-w-[760px]">
        <TableHeader>
          <TableRow>
            {columns.map((column) => (
              <TableHead
                key={column.key}
                className={cn(
                  "whitespace-nowrap text-sm",
                  column.sortable ? "cursor-pointer select-none" : "",
                  column.width,
                )}
                onClick={column.sortable ? () => toggleSort(column.key) : undefined}
              >
                <div className="flex items-center justify-between gap-1">
                  <span>{column.header}</span>
                  {column.sortable && sortConfig.key === column.key ? (
                    sortConfig.direction === "asc" ? (
                      <SortAsc className="h-4 w-4" />
                    ) : (
                      <SortDesc className="h-4 w-4" />
                    )
                  ) : null}
                </div>
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {sortedRows.map((row, index) => (
            <TableRow
              key={getRowKey ? getRowKey(row, index) : index}
              className="hover:bg-muted/50"
            >
              {columns.map((column) => (
                <TableCell
                  key={column.key}
                  className={cn(
                    "px-3 py-2 align-top text-sm",
                    column.wrap ? "whitespace-normal" : "whitespace-nowrap",
                    column.cellClassName,
                  )}
                >
                  {column.render
                    ? column.render(row[column.key], row)
                    : isEmptyValue(row[column.key])
                      ? "—"
                      : row[column.key]}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
