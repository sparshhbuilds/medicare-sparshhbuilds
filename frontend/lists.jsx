import React, { useState } from "react";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import {
  SearchBox,
  useGet,
  Result,
  Empty,
  Field,
  ErrorBox,
  Primary,
  useAction,
} from "./ui";
export function List({
  endpoint,
  version,
  filters = {},
  tools,
  children,
  search = "Search records",
  empty = "No matching records.",
  limit = 10,
}) {
  const [query, setQuery] = useState(""),
    [pager, setPager] = useState({ key: "", page: 1 });
  const key = JSON.stringify([query, filters]),
    page = pager.key === key ? pager.page : 1;
  const params = new URLSearchParams(
    Object.entries({ q: query, ...filters, page, limit }).filter(
      ([, v]) => v !== "" && v != null,
    ),
  );
  const state = useGet(endpoint + "?" + params, version);
  function go(n) {
    setPager({ key, page: n });
  }
  return (
    <>
      <div className="toolbar">
        <SearchBox value={query} set={setQuery} placeholder={search} />
        {tools}
      </div>
      <Result state={state}>
        {(data) => (
          <>
            {data.items.length ? children(data.items) : <Empty>{empty}</Empty>}
            {(data.total > limit || page > 1) && (
              <div className="pagination">
                <button disabled={page === 1} onClick={() => go(page - 1)}>
                  <ChevronLeft size={15} /> Previous
                </button>
                <span>
                  Page {page} of {Math.max(1, Math.ceil(data.total / limit))}
                </span>
                <button
                  disabled={page * limit >= data.total}
                  onClick={() => go(page + 1)}
                >
                  Next <ChevronRight size={15} />
                </button>
              </div>
            )}
          </>
        )}
      </Result>
    </>
  );
}
export function Table({ columns, rows }) {
  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c}>{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr
              key={r.id ?? i}
              onClick={
                r.onOpen
                  ? (e) => {
                      if (!e.target.closest("button,a")) r.onOpen();
                    }
                  : undefined
              }
            >
              {r.cells.map((cell, k) => (
                <td key={k}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export function Form({ onSave, done, children, submit = "Save changes" }) {
  const { busy, error, act } = useAction(done);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const d = Object.fromEntries(new FormData(e.currentTarget));
        act(() => onSave(d));
      }}
    >
      {children}
      <ErrorBox>{error}</ErrorBox>
      <div className="formfoot">
        <Primary busy={busy}>{submit}</Primary>
      </div>
    </form>
  );
}
export function Select({ label, options, ...props }) {
  return (
    <Field label={label}>
      <select {...props}>
        {options.map((o) =>
          Array.isArray(o) ? (
            <option key={o[0]} value={o[0]}>
              {o[1]}
            </option>
          ) : (
            <option key={o} value={o}>
              {o}
            </option>
          ),
        )}
      </select>
    </Field>
  );
}
