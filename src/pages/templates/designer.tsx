import {
  renderCardSvg,
  type CardElement,
  type CardLayoutV1,
} from "@gaurav-ganguly/cardforge-card-renderer";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Bold,
  Circle,
  Copy,
  Image as ImageIcon,
  Italic,
  Minus,
  Move,
  Pencil,
  QrCode,
  Square,
  Trash2,
  Type,
} from "lucide-react";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent as ReactDragEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Alert } from "@/components/ui/page-header";
import { Panel, PanelHeader } from "@/components/ui/panel";
import {
  CARD_BINDINGS,
  createElement,
  defaultBackLayout,
  newElementId,
  sampleCardData,
} from "@/lib/card-layout";
import { cn } from "@/lib/cn";

type Side = "front" | "back";

const HANDLES = ["nw", "n", "ne", "e", "se", "s", "sw", "w"] as const;

type Handle = (typeof HANDLES)[number];

type DragState =
  | {
      mode: "move";
      id: string;
      startX: number;
      startY: number;
      origX: number;
      origY: number;
      pxPerMm: number;
    }
  | {
      mode: "resize";
      id: string;
      handle: Handle;
      startX: number;
      startY: number;
      orig: { x: number; y: number; width: number; height: number };
      pxPerMm: number;
    };

const ELEMENT_DRAG_TYPE = "application/x-cardforge-element";
const MIN_SIZE_MM = 1.5;
const SNAP_MM = 1.2;

const elementLabels: Record<CardElement["type"], string> = {
  text: "Text",
  image: "Image",
  qr: "QR code",
  rect: "Rectangle",
  ellipse: "Ellipse",
  line: "Line",
};

const paletteItems: {
  type: CardElement["type"];
  label: string;
  icon: typeof Type;
}[] = [
  { type: "text", label: "Text", icon: Type },
  { type: "image", label: "Photo", icon: ImageIcon },
  { type: "qr", label: "QR", icon: QrCode },
  { type: "rect", label: "Box", icon: Square },
  { type: "ellipse", label: "Circle", icon: Circle },
  { type: "line", label: "Line", icon: Minus },
];

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

function patchElement(
  layout: CardLayoutV1,
  id: string,
  patch: Record<string, unknown>,
): CardLayoutV1 {
  return {
    ...layout,
    elements: layout.elements.map((element) =>
      element.id === id
        ? ({ ...element, ...patch } as CardElement)
        : element,
    ),
  };
}

function elementSummary(element: CardElement): string {
  switch (element.type) {
    case "text":
      return element.text;
    case "image":
    case "qr":
      return element.value;
    case "rect":
    case "ellipse":
      return element.fill ?? "shape";
    case "line":
      return element.stroke ?? "line";
  }

  return "Element";
}

function normalizeHex(value: string | undefined, fallback = "#ffffff"): string {
  return value && /^#[0-9a-fA-F]{6}$/.test(value) ? value : fallback;
}

interface GuideState {
  vertical: number[];
  horizontal: number[];
}

function snapAxis(
  value: number,
  size: number,
  targets: number[],
  threshold: number,
): { value: number; line: number | null } {
  const anchors = [value, value + size / 2, value + size];
  let best = { delta: 0, line: 0, distance: Number.POSITIVE_INFINITY };

  for (const target of targets) {
    for (const anchor of anchors) {
      const distance = Math.abs(anchor - target);

      if (distance < best.distance) {
        best = { delta: target - anchor, line: target, distance };
      }
    }
  }

  if (best.distance <= threshold) {
    return { value: value + best.delta, line: best.line };
  }

  return { value, line: null };
}

/** Snaps a moving element to the card edges, centre and other elements. */
function snapPosition(
  x: number,
  y: number,
  width: number,
  height: number,
  layout: CardLayoutV1,
  movingId: string,
): { x: number; y: number; guides: GuideState } {
  const xTargets = [0, layout.widthMm / 2, layout.widthMm];
  const yTargets = [0, layout.heightMm / 2, layout.heightMm];

  for (const element of layout.elements) {
    if (element.id === movingId) {
      continue;
    }

    xTargets.push(
      element.xMm,
      element.xMm + element.widthMm / 2,
      element.xMm + element.widthMm,
    );
    yTargets.push(
      element.yMm,
      element.yMm + element.heightMm / 2,
      element.yMm + element.heightMm,
    );
  }

  const snappedX = snapAxis(x, width, xTargets, SNAP_MM);
  const snappedY = snapAxis(y, height, yTargets, SNAP_MM);

  return {
    x: snappedX.value,
    y: snappedY.value,
    guides: {
      vertical: snappedX.line === null ? [] : [snappedX.line],
      horizontal: snappedY.line === null ? [] : [snappedY.line],
    },
  };
}

export function TemplateDesigner({
  initialFront,
  initialBack,
  readOnly,
  saving,
  publishing,
  onSave,
  onPublish,
}: {
  initialFront: CardLayoutV1;
  initialBack: CardLayoutV1 | null;
  readOnly: boolean;
  saving: boolean;
  publishing: boolean;
  onSave: (front: CardLayoutV1, back: CardLayoutV1 | null) => Promise<void>;
  onPublish: () => Promise<void>;
}) {
  const [front, setFront] = useState(initialFront);
  const [back, setBack] = useState<CardLayoutV1 | null>(initialBack);
  const [baseline, setBaseline] = useState({
    front: initialFront,
    back: initialBack,
  });
  const [side, setSide] = useState<Side>("front");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const confirm = useConfirm();
  const errorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (error) {
      errorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [error]);

  const layout = side === "front" ? front : back;
  const selected =
    layout?.elements.find((element) => element.id === selectedId) ?? null;

  const dirty =
    JSON.stringify(front) !== JSON.stringify(baseline.front) ||
    JSON.stringify(back) !== JSON.stringify(baseline.back);

  const applyLayout = (updater: (current: CardLayoutV1) => CardLayoutV1) => {
    if (side === "front") {
      setFront((current) => updater(current));
    } else {
      setBack((current) => (current ? updater(current) : current));
    }
  };

  const onElementPatch = (id: string, patch: Record<string, unknown>) => {
    applyLayout((current) => patchElement(current, id, patch));
  };

  const selectSide = (next: Side) => {
    setSide(next);
    setSelectedId(null);
    setEditingId(null);
  };

  const onAddAt = (
    type: CardElement["type"],
    xMm: number,
    yMm: number,
  ) => {
    if (!layout) {
      return;
    }

    const element = createElement(type, layout.widthMm, layout.heightMm);

    element.xMm = round(
      clamp(xMm - element.widthMm / 2, 0, layout.widthMm - element.widthMm),
    );
    element.yMm = round(
      clamp(yMm - element.heightMm / 2, 0, layout.heightMm - element.heightMm),
    );

    applyLayout((current) => ({
      ...current,
      elements: [...current.elements, element],
    }));
    setSelectedId(element.id);
    setEditingId(null);
  };

  const onAdd = (type: CardElement["type"]) => {
    if (!layout) {
      return;
    }

    onAddAt(type, layout.widthMm / 2, layout.heightMm / 2);
  };

  const onDuplicate = () => {
    if (!layout || !selected) {
      return;
    }

    const copy = {
      ...selected,
      id: newElementId(selected.type),
      xMm: round(selected.xMm + 2),
      yMm: round(selected.yMm + 2),
    } as CardElement;

    applyLayout((current) => ({
      ...current,
      elements: [...current.elements, copy],
    }));
    setSelectedId(copy.id);
    setEditingId(null);
  };

  const onDelete = (id: string) => {
    applyLayout((current) => ({
      ...current,
      elements: current.elements.filter((element) => element.id !== id),
    }));

    if (selectedId === id) {
      setSelectedId(null);
    }

    if (editingId === id) {
      setEditingId(null);
    }
  };

  const onMoveLayer = (id: string, direction: -1 | 1) => {
    applyLayout((current) => {
      const index = current.elements.findIndex((element) => element.id === id);
      const target = index + direction;

      if (index < 0 || target < 0 || target >= current.elements.length) {
        return current;
      }

      const elements = [...current.elements];
      const [moved] = elements.splice(index, 1);

      elements.splice(target, 0, moved);

      return { ...current, elements };
    });
  };

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName ?? "";

      if (
        ["INPUT", "TEXTAREA", "SELECT", "BUTTON", "A"].includes(tag) ||
        event.key === undefined
      ) {
        return;
      }

      if (event.key === "Escape") {
        setSelectedId(null);
        setEditingId(null);
        return;
      }

      if (readOnly || !selected) {
        return;
      }

      if (event.key === "Delete" || event.key === "Backspace") {
        event.preventDefault();
        onDelete(selected.id);
        return;
      }

      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "d") {
        event.preventDefault();
        onDuplicate();
        return;
      }

      const step = event.shiftKey ? 1 : 0.2;

      switch (event.key) {
        case "ArrowLeft":
          event.preventDefault();
          onElementPatch(selected.id, {
            xMm: round(Math.max(0, selected.xMm - step)),
          });
          break;
        case "ArrowRight":
          event.preventDefault();
          onElementPatch(selected.id, {
            xMm: round(
              Math.min(
                (layout?.widthMm ?? 0) - selected.widthMm,
                selected.xMm + step,
              ),
            ),
          });
          break;
        case "ArrowUp":
          event.preventDefault();
          onElementPatch(selected.id, {
            yMm: round(Math.max(0, selected.yMm - step)),
          });
          break;
        case "ArrowDown":
          event.preventDefault();
          onElementPatch(selected.id, {
            yMm: round(
              Math.min(
                (layout?.heightMm ?? 0) - selected.heightMm,
                selected.yMm + step,
              ),
            ),
          });
          break;
      }
    };

    window.addEventListener("keydown", handler);

    return () => window.removeEventListener("keydown", handler);
  }, [readOnly, selected, layout, onDelete, onDuplicate, onElementPatch]);

  const handleSave = async () => {
    setError(null);

    if (!front.elements.length) {
      setError("Add at least one element to the front design.");
      return;
    }

    try {
      await onSave(front, back);
      setBaseline({ front, back });
    } catch (saveError) {
      setError(
        saveError instanceof Error ? saveError.message : "Unable to save.",
      );
    }
  };

  const handlePublish = async () => {
    setError(null);

    if (dirty) {
      setError("Save your draft changes before publishing.");
      return;
    }

    if (
      !(await confirm({
        title: "Publish this version?",
        description:
          "Publish this version? It becomes immutable, and cards can be issued from it.",
        confirmLabel: "Publish",
      }))
    ) {
      return;
    }

    try {
      await onPublish();
    } catch (publishError) {
      setError(
        publishError instanceof Error
          ? publishError.message
          : "Unable to publish.",
      );
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
          <button
            type="button"
            onClick={() => selectSide("front")}
            className={cn(
              "rounded-md px-3 py-1.5 text-sm font-medium",
              side === "front"
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-500 hover:text-slate-800",
            )}
          >
            Front
          </button>
          <button
            type="button"
            onClick={() => selectSide("back")}
            disabled={!back}
            className={cn(
              "rounded-md px-3 py-1.5 text-sm font-medium",
              side === "back"
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-500 hover:text-slate-800 disabled:text-slate-300",
            )}
          >
            Back
          </button>
        </div>

        {!back && !readOnly && (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setBack(defaultBackLayout(front.widthMm, front.heightMm));
              selectSide("back");
            }}
          >
            Add back side
          </Button>
        )}

        <div className="ml-auto flex items-center gap-2">
          {dirty && !readOnly && <Badge tone="warning">Unsaved changes</Badge>}
          {!readOnly && (
            <>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => void handleSave()}
                loading={saving}
                disabled={!dirty}
              >
                Save draft
              </Button>
              <Button
                size="sm"
                onClick={() => void handlePublish()}
                loading={publishing}
                disabled={dirty || saving}
              >
                Publish
              </Button>
            </>
          )}
        </div>
      </div>

      <div ref={errorRef}>
        {error && <Alert>{error}</Alert>}
      </div>

      {readOnly && !dirty && (
        <Alert tone="info">
          This version is read-only. Published versions never change, so create
          a new version to make design edits.
        </Alert>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Panel className="overflow-hidden">
          <div className="flex min-h-[520px] flex-col md:flex-row">
            <ElementPalette onAdd={onAdd} readOnly={readOnly} />

            <div className="flex min-w-0 flex-1 flex-col">
              <CanvasToolbar
                selected={selected}
                layout={layout}
                readOnly={readOnly}
                onPatch={onElementPatch}
                onBackgroundChange={(value) =>
                  applyLayout((current) => ({
                    ...current,
                    background: value,
                  }))
                }
                onDuplicate={onDuplicate}
                onDelete={onDelete}
                onMoveLayer={onMoveLayer}
                onEditText={() => {
                  if (selected?.type === "text") {
                    setEditingId(selected.id);
                  }
                }}
              />

              <div className="flex flex-1 items-center justify-center bg-[radial-gradient(circle_at_center,#e2e8f0_1px,transparent_1px)] bg-[length:16px_16px] p-5 sm:p-8">
                {layout ? (
                  <CardCanvas
                    key={side}
                    layout={layout}
                    selectedId={selectedId}
                    editingId={editingId}
                    readOnly={readOnly}
                    onSelect={setSelectedId}
                    onStartEdit={(id) => {
                      setSelectedId(id);
                      setEditingId(id);
                    }}
                    onStopEdit={() => setEditingId(null)}
                    onElementChange={onElementPatch}
                    onAddAt={onAddAt}
                  />
                ) : (
                  <p className="py-16 text-center text-sm text-slate-500">
                    Add a back side to start designing it.
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-slate-200 px-5 py-2.5 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <Move className="h-3.5 w-3.5" />
                  Drag to move
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Pencil className="h-3.5 w-3.5" />
                  Double-click text to edit
                </span>
                <span>{front.widthMm} × {front.heightMm} mm</span>
              </div>
            </div>
          </div>
        </Panel>

        <Panel className="h-fit lg:sticky lg:top-20">
          <PanelHeader
            title={selected ? "Properties" : "Design"}
            description={
              selected
                ? `${elementLabels[selected.type]} element`
                : "Select an element on the card to edit it."
            }
          />

          <div className="max-h-[calc(100vh-14rem)] space-y-4 overflow-y-auto px-5 py-4">
            {layout ? (
              selected ? (
                <ElementInspector
                  element={selected}
                  readOnly={readOnly}
                  onPatch={(patch) => onElementPatch(selected.id, patch)}
                />
              ) : (
                <LayoutInspector
                  layout={layout}
                  readOnly={readOnly}
                  onChange={applyLayout}
                />
              )
            ) : null}

            {layout && (
              <div>
                <p className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-400">
                  Layers ({layout.elements.length})
                </p>
                <ul className="space-y-1">
                  {[...layout.elements].reverse().map((element) => (
                    <li key={element.id} className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedId(element.id);
                          setEditingId(null);
                        }}
                        className={cn(
                          "min-w-0 flex-1 rounded-lg border px-2.5 py-1.5 text-left text-xs",
                          element.id === selectedId
                            ? "border-indigo-300 bg-indigo-50 text-indigo-900"
                            : "border-slate-200 text-slate-600 hover:bg-slate-50",
                        )}
                      >
                        <span className="font-medium">
                          {elementLabels[element.type]}
                        </span>
                        <span className="ml-1.5 truncate text-slate-400">
                          {elementSummary(element).slice(0, 36)}
                        </span>
                      </button>
                      {!readOnly && (
                        <div className="flex shrink-0">
                          <button
                            type="button"
                            onClick={() => onMoveLayer(element.id, 1)}
                            title="Bring forward"
                            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onMoveLayer(element.id, -1)}
                            title="Send backward"
                            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </Panel>
      </div>
    </div>
  );
}

function ElementPalette({
  onAdd,
  readOnly,
}: {
  onAdd: (type: CardElement["type"]) => void;
  readOnly: boolean;
}) {
  return (
    <div className="flex shrink-0 gap-1 overflow-x-auto border-b border-slate-200 bg-slate-50/80 p-2 md:w-[96px] md:flex-col md:overflow-visible md:border-b-0 md:border-r">
      <p className="hidden px-1 pb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400 md:block">
        Insert
      </p>
      {paletteItems.map((item) => {
        const Icon = item.icon;

        return (
          <button
            key={item.type}
            type="button"
            disabled={readOnly}
            draggable={!readOnly}
            onDragStart={(event) => {
              event.dataTransfer.setData(ELEMENT_DRAG_TYPE, item.type);
              event.dataTransfer.effectAllowed = "copy";
            }}
            onClick={() => onAdd(item.type)}
            title={`Add ${item.label} — click, or drag onto the card`}
            className="flex min-w-[62px] cursor-grab flex-col items-center gap-1 rounded-lg px-2 py-2 text-[11px] font-medium text-slate-600 transition hover:bg-white hover:text-slate-900 hover:shadow-sm active:cursor-grabbing disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Icon className="h-4 w-4" />
            {item.label}
          </button>
        );
      })}
    </div>
  );
}

function CanvasToolbar({
  selected,
  layout,
  readOnly,
  onPatch,
  onBackgroundChange,
  onDuplicate,
  onDelete,
  onMoveLayer,
  onEditText,
}: {
  selected: CardElement | null;
  layout: CardLayoutV1 | null;
  readOnly: boolean;
  onPatch: (id: string, patch: Record<string, unknown>) => void;
  onBackgroundChange: (value: string) => void;
  onDuplicate: () => void;
  onDelete: (id: string) => void;
  onMoveLayer: (id: string, direction: -1 | 1) => void;
  onEditText: () => void;
}) {
  const patch = (value: Record<string, unknown>) => {
    if (selected) {
      onPatch(selected.id, value);
    }
  };

  return (
    <div className="flex min-h-[52px] flex-wrap items-center gap-1.5 border-b border-slate-200 bg-white px-3 py-2">
      {!selected ? (
        <>
          <span className="text-sm text-slate-500">
            {readOnly
              ? "Read-only preview"
              : "Click an element to edit it, or drag one from the palette"}
          </span>
          {layout && (
            <div className="ml-auto flex items-center gap-2">
              <span className="text-xs text-slate-400">Background</span>
              <ColorSwatch
                label="Card background"
                value={layout.background ?? "#ffffff"}
                disabled={readOnly}
                onChange={onBackgroundChange}
              />
            </div>
          )}
        </>
      ) : (
        <>
          <span className="mr-1 text-sm font-medium text-slate-800">
            {elementLabels[selected.type]}
          </span>
          <ToolbarDivider />

          {selected.type === "text" && (
            <>
              <FontSizeStepper
                value={selected.fontSizePt ?? 10}
                disabled={readOnly}
                onChange={(value) => patch({ fontSizePt: value })}
              />

              <IconToggle
                label="Bold"
                active={selected.fontWeight === "bold"}
                disabled={readOnly}
                onClick={() =>
                  patch({
                    fontWeight:
                      selected.fontWeight === "bold" ? "normal" : "bold",
                  })
                }
              >
                <Bold className="h-4 w-4" />
              </IconToggle>
              <IconToggle
                label="Italic"
                active={selected.fontStyle === "italic"}
                disabled={readOnly}
                onClick={() =>
                  patch({
                    fontStyle:
                      selected.fontStyle === "italic" ? "normal" : "italic",
                  })
                }
              >
                <Italic className="h-4 w-4" />
              </IconToggle>

              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                {(
                  [
                    ["left", AlignLeft],
                    ["center", AlignCenter],
                    ["right", AlignRight],
                  ] as const
                ).map(([value, Icon]) => (
                  <button
                    key={value}
                    type="button"
                    disabled={readOnly}
                    onClick={() => patch({ align: value })}
                    title={`Align ${value}`}
                    className={cn(
                      "rounded-md p-1.5",
                      (selected.align ?? "left") === value
                        ? "bg-white text-slate-900 shadow-sm"
                        : "text-slate-500 hover:text-slate-800",
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </button>
                ))}
              </div>

              <ColorSwatch
                label="Text colour"
                value={selected.color ?? "#111827"}
                disabled={readOnly}
                onChange={(value) => patch({ color: value })}
              />

              {!readOnly && (
                <IconButton label="Edit text" onClick={onEditText}>
                  <Pencil className="h-4 w-4" />
                </IconButton>
              )}
            </>
          )}

          {(selected.type === "rect" || selected.type === "ellipse") && (
            <>
              <ColorSwatch
                label="Fill colour"
                value={selected.fill ?? "#e0e7ff"}
                disabled={readOnly}
                onChange={(value) => patch({ fill: value })}
              />
              <ColorSwatch
                label="Stroke colour"
                value={selected.stroke ?? "#94a3b8"}
                disabled={readOnly}
                onChange={(value) => patch({ stroke: value })}
              />
              {selected.type === "rect" && (
                <Stepper
                  label="Corner radius"
                  value={selected.borderRadiusMm ?? 0}
                  step={0.5}
                  min={0}
                  disabled={readOnly}
                  onChange={(value) => patch({ borderRadiusMm: value })}
                />
              )}
            </>
          )}

          {selected.type === "line" && (
            <>
              <ColorSwatch
                label="Line colour"
                value={selected.stroke ?? "#94a3b8"}
                disabled={readOnly}
                onChange={(value) => patch({ stroke: value })}
              />
              <Stepper
                label="Line width"
                value={selected.strokeWidthMm ?? 0.3}
                step={0.05}
                min={0.05}
                precision={2}
                disabled={readOnly}
                onChange={(value) => patch({ strokeWidthMm: value })}
              />
            </>
          )}

          {selected.type === "qr" && (
            <>
              <ColorSwatch
                label="QR colour"
                value={selected.foreground ?? "#000000"}
                disabled={readOnly}
                onChange={(value) => patch({ foreground: value })}
              />
              <ColorSwatch
                label="QR background"
                value={selected.background ?? "#ffffff"}
                disabled={readOnly}
                onChange={(value) => patch({ background: value })}
              />
            </>
          )}

          {selected.type === "image" && (
            <span className="text-xs text-slate-500">
              {selected.source === "binding"
                ? `Photo from ${selected.value}`
                : "Fixed image URL"}
            </span>
          )}

          <div className="ml-auto flex items-center gap-0.5">
            <IconButton
              label="Bring forward"
              disabled={readOnly}
              onClick={() => onMoveLayer(selected.id, 1)}
            >
              <ArrowUp className="h-4 w-4" />
            </IconButton>
            <IconButton
              label="Send backward"
              disabled={readOnly}
              onClick={() => onMoveLayer(selected.id, -1)}
            >
              <ArrowDown className="h-4 w-4" />
            </IconButton>
            <ToolbarDivider />
            <IconButton
              label="Duplicate"
              disabled={readOnly}
              onClick={onDuplicate}
            >
              <Copy className="h-4 w-4" />
            </IconButton>
            <IconButton
              label="Delete"
              disabled={readOnly}
              onClick={() => onDelete(selected.id)}
            >
              <Trash2 className="h-4 w-4" />
            </IconButton>
          </div>
        </>
      )}
    </div>
  );
}

function ToolbarDivider() {
  return <span className="mx-1 h-5 w-px bg-slate-200" />;
}

function IconButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
      className="rounded-md p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-30"
    >
      {children}
    </button>
  );
}

function IconToggle({
  label,
  active,
  disabled,
  onClick,
  children,
}: {
  label: string;
  active: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      title={label}
      aria-label={label}
      className={cn(
        "rounded-md p-1.5 transition disabled:cursor-not-allowed disabled:opacity-30",
        active
          ? "bg-indigo-50 text-indigo-700"
          : "text-slate-500 hover:bg-slate-100 hover:text-slate-900",
      )}
    >
      {children}
    </button>
  );
}

function ColorSwatch({
  label,
  value,
  onChange,
  disabled,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  return (
    <label
      title={label}
      className={cn(
        "relative inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-slate-300 bg-white p-0.5",
        disabled ? "cursor-not-allowed opacity-40" : "cursor-pointer",
      )}
    >
      <span
        className="h-full w-full rounded-[4px] ring-1 ring-inset ring-black/10"
        style={{ backgroundColor: normalizeHex(value) }}
      />
      <input
        type="color"
        aria-label={label}
        value={normalizeHex(value)}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
      />
    </label>
  );
}

function FontSizeStepper({
  value,
  onChange,
  disabled,
}: {
  value: number;
  onChange: (value: number) => void;
  disabled?: boolean;
}) {
  return (
    <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white">
      <button
        type="button"
        disabled={disabled}
        onClick={() => onChange(round(Math.max(4, value - 0.5)))}
        className="px-2 py-1 text-slate-500 hover:text-slate-900 disabled:opacity-30"
        aria-label="Decrease font size"
      >
        −
      </button>
      <span className="min-w-10 text-center text-xs font-medium text-slate-700">
        {value} pt
      </span>
      <button
        type="button"
        disabled={disabled}
        onClick={() => onChange(round(Math.min(72, value + 0.5)))}
        className="px-2 py-1 text-slate-500 hover:text-slate-900 disabled:opacity-30"
        aria-label="Increase font size"
      >
        +
      </button>
    </div>
  );
}

function Stepper({
  label,
  value,
  onChange,
  step,
  min,
  max,
  precision = 1,
  disabled,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  step: number;
  min?: number;
  max?: number;
  precision?: number;
  disabled?: boolean;
}) {
  const change = (next: number) => {
    const clamped = clamp(
      next,
      min ?? Number.NEGATIVE_INFINITY,
      max ?? Number.POSITIVE_INFINITY,
    );

    onChange(Number(clamped.toFixed(precision)));
  };

  return (
    <div
      className="inline-flex items-center rounded-lg border border-slate-200 bg-white"
      title={label}
    >
      <button
        type="button"
        disabled={disabled}
        onClick={() => change(value - step)}
        className="px-2 py-1 text-slate-500 hover:text-slate-900 disabled:opacity-30"
        aria-label={`Decrease ${label}`}
      >
        −
      </button>
      <span className="min-w-10 text-center text-xs font-medium text-slate-700">
        {value}
      </span>
      <button
        type="button"
        disabled={disabled}
        onClick={() => change(value + step)}
        className="px-2 py-1 text-slate-500 hover:text-slate-900 disabled:opacity-30"
        aria-label={`Increase ${label}`}
      >
        +
      </button>
    </div>
  );
}

function CardCanvas({
  layout,
  selectedId,
  editingId,
  readOnly,
  onSelect,
  onStartEdit,
  onStopEdit,
  onElementChange,
  onAddAt,
}: {
  layout: CardLayoutV1;
  selectedId: string | null;
  editingId: string | null;
  readOnly: boolean;
  onSelect: (id: string | null) => void;
  onStartEdit: (id: string) => void;
  onStopEdit: () => void;
  onElementChange: (id: string, patch: Record<string, unknown>) => void;
  onAddAt: (type: CardElement["type"], xMm: number, yMm: number) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragState | null>(null);
  const [guides, setGuides] = useState<GuideState>({
    vertical: [],
    horizontal: [],
  });
  const [widthPx, setWidthPx] = useState(0);
  const [draft, setDraft] = useState("");

  const svg = useMemo(
    () => renderCardSvg(layout, sampleCardData),
    [layout],
  );

  useEffect(() => {
    const element = containerRef.current;

    if (!element) {
      return;
    }

    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width;

      if (width) {
        setWidthPx(width);
      }
    });

    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  const editing =
    editingId !== null
      ? layout.elements.find((element) => element.id === editingId) ?? null
      : null;

  useEffect(() => {
    if (!editingId) {
      setDraft("");
      return;
    }

    const element = layout.elements.find((item) => item.id === editingId);

    if (element?.type === "text") {
      setDraft(element.text);
    }
  }, [editingId, layout.elements]);

  const capture = (event: ReactPointerEvent<HTMLElement>) => {
    const container = containerRef.current;

    if (!container) {
      return;
    }

    try {
      container.setPointerCapture(event.pointerId);
    } catch {
      // Synthetic events and some touch browsers do not allow capture.
    }
  };

  const startMove = (
    event: ReactPointerEvent<HTMLDivElement>,
    element: CardElement,
  ) => {
    event.preventDefault();
    event.stopPropagation();
    onSelect(element.id);

    if (readOnly || editingId === element.id) {
      return;
    }

    const container = containerRef.current;

    if (!container) {
      return;
    }

    const rect = container.getBoundingClientRect();

    capture(event);
    dragRef.current = {
      mode: "move",
      id: element.id,
      startX: event.clientX,
      startY: event.clientY,
      origX: element.xMm,
      origY: element.yMm,
      pxPerMm: rect.width / layout.widthMm,
    };
  };

  const startResize = (
    event: ReactPointerEvent<HTMLSpanElement>,
    element: CardElement,
    handle: Handle,
  ) => {
    event.preventDefault();
    event.stopPropagation();

    if (readOnly) {
      return;
    }

    const container = containerRef.current;

    if (!container) {
      return;
    }

    const rect = container.getBoundingClientRect();

    onSelect(element.id);
    capture(event);
    dragRef.current = {
      mode: "resize",
      id: element.id,
      handle,
      startX: event.clientX,
      startY: event.clientY,
      orig: {
        x: element.xMm,
        y: element.yMm,
        width: element.widthMm,
        height: element.heightMm,
      },
      pxPerMm: rect.width / layout.widthMm,
    };
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;

    if (!drag) {
      return;
    }

    const element = layout.elements.find((item) => item.id === drag.id);

    if (!element) {
      return;
    }

    const dx = (event.clientX - drag.startX) / drag.pxPerMm;
    const dy = (event.clientY - drag.startY) / drag.pxPerMm;

    if (drag.mode === "move") {
      const x = clamp(drag.origX + dx, 0, layout.widthMm - element.widthMm);
      const y = clamp(drag.origY + dy, 0, layout.heightMm - element.heightMm);
      const snapped = snapPosition(
        x,
        y,
        element.widthMm,
        element.heightMm,
        layout,
        element.id,
      );

      onElementChange(element.id, {
        xMm: round(snapped.x),
        yMm: round(snapped.y),
      });
      setGuides(snapped.guides);
      return;
    }

    const { orig, handle } = drag;
    let x = orig.x;
    let y = orig.y;
    let width = orig.width;
    let height = orig.height;

    if (handle.includes("e")) {
      width = clamp(
        orig.width + dx,
        MIN_SIZE_MM,
        layout.widthMm - orig.x,
      );
    }

    if (handle.includes("s")) {
      height = clamp(
        orig.height + dy,
        MIN_SIZE_MM,
        layout.heightMm - orig.y,
      );
    }

    if (handle.includes("w")) {
      const right = orig.x + orig.width;

      x = clamp(orig.x + dx, 0, right - MIN_SIZE_MM);
      width = right - x;
    }

    if (handle.includes("n")) {
      const bottom = orig.y + orig.height;

      y = clamp(orig.y + dy, 0, bottom - MIN_SIZE_MM);
      height = bottom - y;
    }

    onElementChange(element.id, {
      xMm: round(x),
      yMm: round(y),
      widthMm: round(width),
      heightMm: round(height),
    });
  };

  const endDrag = () => {
    dragRef.current = null;
    setGuides({ vertical: [], horizontal: [] });
  };

  const commitEdit = () => {
    if (editing?.type === "text" && draft !== editing.text) {
      onElementChange(editing.id, { text: draft });
    }

    onStopEdit();
  };

  const onDrop = (event: ReactDragEvent<HTMLDivElement>) => {
    if (readOnly) {
      return;
    }

    const type = event.dataTransfer.getData(
      ELEMENT_DRAG_TYPE,
    ) as CardElement["type"];

    if (!type) {
      return;
    }

    event.preventDefault();

    const container = containerRef.current;

    if (!container) {
      return;
    }

    const rect = container.getBoundingClientRect();
    const xMm = ((event.clientX - rect.left) / rect.width) * layout.widthMm;
    const yMm = ((event.clientY - rect.top) / rect.height) * layout.heightMm;

    onAddAt(type, xMm, yMm);
  };

  const pxPerMm = widthPx > 0 ? widthPx / layout.widthMm : 0;

  return (
    <div className="mx-auto w-full max-w-3xl">
      <div
        ref={containerRef}
        className="relative touch-none select-none overflow-hidden rounded-lg shadow-xl ring-1 ring-slate-900/10"
        style={{ aspectRatio: `${layout.widthMm} / ${layout.heightMm}` }}
        onPointerDown={() => {
          if (!editingId) {
            onSelect(null);
          }
        }}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onDragOver={(event) => {
          if (!readOnly) {
            event.preventDefault();
            event.dataTransfer.dropEffect = "copy";
          }
        }}
        onDrop={onDrop}
      >
        <div
          className="card-svg pointer-events-none absolute inset-0"
          dangerouslySetInnerHTML={{ __html: svg }}
        />

        {layout.elements.map((element) => {
          const selected = element.id === selectedId;

          return (
            <div
              key={element.id}
              role="button"
              tabIndex={0}
              aria-label={`${elementLabels[element.type]} element`}
              onPointerDown={(event) => startMove(event, element)}
              onDoubleClick={() => {
                if (!readOnly && element.type === "text") {
                  onStartEdit(element.id);
                }
              }}
              onKeyDown={(event) => {
                if (
                  event.key === "Enter" &&
                  !readOnly &&
                  element.type === "text"
                ) {
                  event.preventDefault();
                  onStartEdit(element.id);
                }
              }}
              style={{
                left: `${(element.xMm / layout.widthMm) * 100}%`,
                top: `${(element.yMm / layout.heightMm) * 100}%`,
                width: `${(element.widthMm / layout.widthMm) * 100}%`,
                height: `${(element.heightMm / layout.heightMm) * 100}%`,
                transform: element.rotation
                  ? `rotate(${element.rotation}deg)`
                  : undefined,
              }}
              className={cn(
                "absolute border border-dashed border-transparent",
                selected
                  ? "border-indigo-500 bg-indigo-500/5 ring-1 ring-indigo-500"
                  : "hover:border-indigo-300",
                readOnly ? "cursor-pointer" : "cursor-move",
              )}
            >
              {selected && !readOnly && editingId !== element.id && (
                <>
                  {HANDLES.map((handle) => (
                    <span
                      key={handle}
                      onPointerDown={(event) =>
                        startResize(event, element, handle)
                      }
                      className={cn(
                        "absolute z-10 h-2.5 w-2.5 rounded-sm border border-indigo-600 bg-white shadow-sm",
                        handle === "nw" &&
                          "-left-1.5 -top-1.5 cursor-nwse-resize",
                        handle === "n" &&
                          "-top-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize",
                        handle === "ne" &&
                          "-right-1.5 -top-1.5 cursor-nesw-resize",
                        handle === "e" &&
                          "-right-1.5 top-1/2 -translate-y-1/2 cursor-ew-resize",
                        handle === "se" &&
                          "-bottom-1.5 -right-1.5 cursor-nwse-resize",
                        handle === "s" &&
                          "-bottom-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize",
                        handle === "sw" &&
                          "-bottom-1.5 -left-1.5 cursor-nesw-resize",
                        handle === "w" &&
                          "-left-1.5 top-1/2 -translate-y-1/2 cursor-ew-resize",
                      )}
                    />
                  ))}
                </>
              )}
            </div>
          );
        })}

        {editing?.type === "text" && (
          <textarea
            autoFocus
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onPointerDown={(event) => event.stopPropagation()}
            onBlur={commitEdit}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.preventDefault();
                setDraft(editing.text);
                onStopEdit();
              } else if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                commitEdit();
              }
            }}
            style={{
              left: `${(editing.xMm / layout.widthMm) * 100}%`,
              top: `${(editing.yMm / layout.heightMm) * 100}%`,
              width: `${(editing.widthMm / layout.widthMm) * 100}%`,
              height: `${(editing.heightMm / layout.heightMm) * 100}%`,
              transform: editing.rotation
                ? `rotate(${editing.rotation}deg)`
                : undefined,
              fontSize: `${
                editing.fontSizePt && pxPerMm
                  ? editing.fontSizePt * 0.3528 * pxPerMm
                  : 13
              }px`,
              lineHeight: editing.lineHeight ?? 1.2,
              textAlign: editing.align ?? "left",
              color: normalizeHex(editing.color, "#111827"),
            }}
            className="absolute z-20 resize-none select-text rounded-sm border-2 border-indigo-500 bg-white/95 p-0 outline-none"
            aria-label="Edit text content"
          />
        )}

        {guides.vertical.map((value) => (
          <div
            key={`v-${value}`}
            className="pointer-events-none absolute inset-y-0 z-30 w-px bg-fuchsia-500"
            style={{ left: `${(value / layout.widthMm) * 100}%` }}
          />
        ))}
        {guides.horizontal.map((value) => (
          <div
            key={`h-${value}`}
            className="pointer-events-none absolute inset-x-0 z-30 h-px bg-fuchsia-500"
            style={{ top: `${(value / layout.heightMm) * 100}%` }}
          />
        ))}
      </div>
    </div>
  );
}

function LayoutInspector({
  layout,
  readOnly,
  onChange,
}: {
  layout: CardLayoutV1;
  readOnly: boolean;
  onChange: (updater: (current: CardLayoutV1) => CardLayoutV1) => void;
}) {
  return (
    <div className="space-y-4">
      <Field label="Background colour">
        <ColorInput
          value={layout.background ?? "#ffffff"}
          disabled={readOnly}
          onChange={(value) =>
            onChange((current) => ({ ...current, background: value }))
          }
        />
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <NumberField
          label="Width (mm)"
          value={layout.widthMm}
          min={10}
          step={0.1}
          disabled={readOnly}
          onChange={(value) =>
            onChange((current) => ({ ...current, widthMm: value }))
          }
        />
        <NumberField
          label="Height (mm)"
          value={layout.heightMm}
          min={10}
          step={0.1}
          disabled={readOnly}
          onChange={(value) =>
            onChange((current) => ({ ...current, heightMm: value }))
          }
        />
      </div>

      <p className="text-xs text-slate-500">
        CR80 cards are 85.6 × 54 mm. Changing the size does not resize existing
        elements.
      </p>
    </div>
  );
}

function ElementInspector({
  element,
  readOnly,
  onPatch,
}: {
  element: CardElement;
  readOnly: boolean;
  onPatch: (patch: Record<string, unknown>) => void;
}) {
  return (
    <div className="space-y-4">
      {element.type === "text" && (
        <TextSettings
          element={element}
          readOnly={readOnly}
          onPatch={onPatch}
        />
      )}

      {element.type === "image" && (
        <ImageSettings
          element={element}
          readOnly={readOnly}
          onPatch={onPatch}
        />
      )}

      {element.type === "qr" && (
        <QrSettings element={element} readOnly={readOnly} onPatch={onPatch} />
      )}

      {(element.type === "rect" || element.type === "ellipse") && (
        <ShapeSettings
          element={element}
          readOnly={readOnly}
          onPatch={onPatch}
          withRadius={element.type === "rect"}
        />
      )}

      {element.type === "line" && (
        <LineSettings
          element={element}
          readOnly={readOnly}
          onPatch={onPatch}
        />
      )}

      <details className="rounded-lg border border-slate-200">
        <summary className="cursor-pointer px-3 py-2 text-xs font-medium text-slate-600">
          Position, size and rotation
        </summary>
        <div className="grid grid-cols-2 gap-3 border-t border-slate-100 p-3">
          <NumberField
            label="X (mm)"
            value={element.xMm}
            step={0.1}
            disabled={readOnly}
            onChange={(value) => onPatch({ xMm: value })}
          />
          <NumberField
            label="Y (mm)"
            value={element.yMm}
            step={0.1}
            disabled={readOnly}
            onChange={(value) => onPatch({ yMm: value })}
          />
          <NumberField
            label="Width (mm)"
            value={element.widthMm}
            min={0.5}
            step={0.1}
            disabled={readOnly}
            onChange={(value) => onPatch({ widthMm: value })}
          />
          <NumberField
            label="Height (mm)"
            value={element.heightMm}
            min={0.5}
            step={0.1}
            disabled={readOnly}
            onChange={(value) => onPatch({ heightMm: value })}
          />
          <NumberField
            label="Rotation (°)"
            value={element.rotation ?? 0}
            step={1}
            disabled={readOnly}
            onChange={(value) => onPatch({ rotation: value })}
          />
          <Field label="Opacity">
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={element.opacity ?? 1}
              disabled={readOnly}
              onChange={(event) =>
                onPatch({ opacity: Number(event.target.value) })
              }
              className="mt-2 w-full accent-indigo-600"
            />
          </Field>
        </div>
      </details>
    </div>
  );
}

function TextSettings({
  element,
  readOnly,
  onPatch,
}: {
  element: Extract<CardElement, { type: "text" }>;
  readOnly: boolean;
  onPatch: (patch: Record<string, unknown>) => void;
}) {
  return (
    <div className="space-y-3">
      <Field
        label="Text"
        hint="Use {{binding}} placeholders, for example {{person.fullName}}."
      >
        <Textarea
          value={element.text}
          disabled={readOnly}
          onChange={(event) => onPatch({ text: event.target.value })}
          rows={3}
          className="min-h-16"
        />
      </Field>

      <Field label="Insert binding">
        <Select
          value=""
          disabled={readOnly}
          onChange={(event) => {
            if (event.target.value) {
              onPatch({
                text: `${element.text}{{${event.target.value}}}`,
              });
            }
          }}
        >
          <option value="">Choose a binding…</option>
          {CARD_BINDINGS.map((binding) => (
            <option key={binding} value={binding}>
              {binding}
            </option>
          ))}
        </Select>
      </Field>

      <details className="rounded-lg border border-slate-200">
        <summary className="cursor-pointer px-3 py-2 text-xs font-medium text-slate-600">
          Typography
        </summary>
        <div className="grid grid-cols-2 gap-3 border-t border-slate-100 p-3">
          <NumberField
            label="Font size (pt)"
            value={element.fontSizePt ?? 10}
            min={4}
            step={0.5}
            disabled={readOnly}
            onChange={(value) => onPatch({ fontSizePt: value })}
          />
          <NumberField
            label="Line height"
            value={element.lineHeight ?? 1.2}
            min={0.8}
            step={0.05}
            disabled={readOnly}
            onChange={(value) => onPatch({ lineHeight: value })}
          />
          <Field label="Weight">
            <Select
              value={element.fontWeight ?? "normal"}
              disabled={readOnly}
              onChange={(event) => onPatch({ fontWeight: event.target.value })}
            >
              <option value="normal">Normal</option>
              <option value="bold">Bold</option>
            </Select>
          </Field>
          <Field label="Style">
            <Select
              value={element.fontStyle ?? "normal"}
              disabled={readOnly}
              onChange={(event) => onPatch({ fontStyle: event.target.value })}
            >
              <option value="normal">Normal</option>
              <option value="italic">Italic</option>
            </Select>
          </Field>
          <Field label="Align">
            <Select
              value={element.align ?? "left"}
              disabled={readOnly}
              onChange={(event) => onPatch({ align: event.target.value })}
            >
              <option value="left">Left</option>
              <option value="center">Center</option>
              <option value="right">Right</option>
            </Select>
          </Field>
          <Field label="Vertical align">
            <Select
              value={element.verticalAlign ?? "top"}
              disabled={readOnly}
              onChange={(event) =>
                onPatch({ verticalAlign: event.target.value })
              }
            >
              <option value="top">Top</option>
              <option value="middle">Middle</option>
              <option value="bottom">Bottom</option>
            </Select>
          </Field>
          <div className="col-span-2">
            <Field label="Colour">
              <ColorInput
                value={element.color ?? "#111827"}
                disabled={readOnly}
                onChange={(value) => onPatch({ color: value })}
              />
            </Field>
          </div>
        </div>
      </details>
    </div>
  );
}

function ImageSettings({
  element,
  readOnly,
  onPatch,
}: {
  element: Extract<CardElement, { type: "image" }>;
  readOnly: boolean;
  onPatch: (patch: Record<string, unknown>) => void;
}) {
  return (
    <div className="space-y-3">
      <Field label="Source">
        <Select
          value={element.source}
          disabled={readOnly}
          onChange={(event) =>
            onPatch({
              source: event.target.value,
              value:
                event.target.value === "binding" ? "person.photoUrl" : "",
            })
          }
        >
          <option value="binding">Card data binding</option>
          <option value="url">Fixed URL</option>
        </Select>
      </Field>

      {element.source === "binding" ? (
        <Field label="Binding">
          <Select
            value={element.value}
            disabled={readOnly}
            onChange={(event) => onPatch({ value: event.target.value })}
          >
            {CARD_BINDINGS.map((binding) => (
              <option key={binding} value={binding}>
                {binding}
              </option>
            ))}
          </Select>
        </Field>
      ) : (
        <Field label="Image URL" hint="Use an https URL or a data URL.">
          <Input
            value={element.value}
            disabled={readOnly}
            onChange={(event) => onPatch({ value: event.target.value })}
          />
        </Field>
      )}

      <Field label="Fit">
        <Select
          value={element.fit ?? "cover"}
          disabled={readOnly}
          onChange={(event) => onPatch({ fit: event.target.value })}
        >
          <option value="cover">Cover</option>
          <option value="contain">Contain</option>
          <option value="fill">Stretch</option>
        </Select>
      </Field>
    </div>
  );
}

function QrSettings({
  element,
  readOnly,
  onPatch,
}: {
  element: Extract<CardElement, { type: "qr" }>;
  readOnly: boolean;
  onPatch: (patch: Record<string, unknown>) => void;
}) {
  return (
    <div className="space-y-3">
      <Field label="Value binding">
        <Select
          value={
            (CARD_BINDINGS as readonly string[]).includes(element.value)
              ? element.value
              : ""
          }
          disabled={readOnly}
          onChange={(event) => onPatch({ value: event.target.value })}
        >
          <option value="">Choose a binding…</option>
          {CARD_BINDINGS.map((binding) => (
            <option key={binding} value={binding}>
              {binding}
            </option>
          ))}
        </Select>
      </Field>

      <Field label="Or custom value">
        <Input
          value={element.value}
          disabled={readOnly}
          onChange={(event) => onPatch({ value: event.target.value })}
        />
      </Field>

      <Field label="Error correction">
        <Select
          value={element.errorCorrection ?? "M"}
          disabled={readOnly}
          onChange={(event) => onPatch({ errorCorrection: event.target.value })}
        >
          <option value="L">Low</option>
          <option value="M">Medium</option>
          <option value="Q">Quartile</option>
          <option value="H">High</option>
        </Select>
      </Field>
    </div>
  );
}

function ShapeSettings({
  element,
  readOnly,
  onPatch,
  withRadius = false,
}: {
  element: Extract<CardElement, { type: "rect" | "ellipse" }>;
  readOnly: boolean;
  onPatch: (patch: Record<string, unknown>) => void;
  withRadius?: boolean;
}) {
  return (
    <div className="space-y-3">
      <Field label="Fill colour">
        <ColorInput
          value={element.fill ?? "#e0e7ff"}
          disabled={readOnly}
          onChange={(value) => onPatch({ fill: value })}
        />
      </Field>

      <Field label="Stroke colour">
        <ColorInput
          value={element.stroke ?? "#94a3b8"}
          disabled={readOnly}
          onChange={(value) => onPatch({ stroke: value })}
        />
      </Field>

      <NumberField
        label="Stroke width (mm)"
        value={element.strokeWidthMm ?? 0}
        min={0}
        step={0.05}
        disabled={readOnly}
        onChange={(value) => onPatch({ strokeWidthMm: value })}
      />

      {withRadius && element.type === "rect" && (
        <NumberField
          label="Corner radius (mm)"
          value={element.borderRadiusMm ?? 0}
          min={0}
          step={0.5}
          disabled={readOnly}
          onChange={(value) => onPatch({ borderRadiusMm: value })}
        />
      )}
    </div>
  );
}

function LineSettings({
  element,
  readOnly,
  onPatch,
}: {
  element: Extract<CardElement, { type: "line" }>;
  readOnly: boolean;
  onPatch: (patch: Record<string, unknown>) => void;
}) {
  return (
    <div className="space-y-3">
      <Field label="Stroke colour">
        <ColorInput
          value={element.stroke ?? "#94a3b8"}
          disabled={readOnly}
          onChange={(value) => onPatch({ stroke: value })}
        />
      </Field>
      <NumberField
        label="Stroke width (mm)"
        value={element.strokeWidthMm ?? 0.3}
        min={0.05}
        step={0.05}
        disabled={readOnly}
        onChange={(value) => onPatch({ strokeWidthMm: value })}
      />
    </div>
  );
}

function NumberField({
  label,
  value,
  onChange,
  disabled,
  min,
  max,
  step = 1,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  disabled?: boolean;
  min?: number;
  max?: number;
  step?: number;
}) {
  return (
    <Field label={label}>
      <Input
        type="number"
        value={Number.isFinite(value) ? value : ""}
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        onChange={(event) => {
          const next = Number(event.target.value);

          if (event.target.value !== "" && Number.isFinite(next)) {
            onChange(next);
          }
        }}
      />
    </Field>
  );
}

function ColorInput({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex items-center gap-2">
      <input
        type="color"
        value={normalizeHex(value)}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        className="h-9 w-12 cursor-pointer rounded-lg border border-slate-300 bg-white p-1 disabled:cursor-not-allowed"
      />
      <Input
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        className="font-mono text-xs"
      />
    </div>
  );
}
