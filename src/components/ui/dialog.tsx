"use client";

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

const Dialog = DialogPrimitive.Root;
const DialogTrigger = DialogPrimitive.Trigger;
const DialogPortal = DialogPrimitive.Portal;
const DialogClose = DialogPrimitive.Close;

const DialogOverlay = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Overlay
    ref={ref}
    className={cn(
      "fixed inset-0 z-50 bg-black/65 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
      className,
    )}
    {...props}
  />
));
DialogOverlay.displayName = DialogPrimitive.Overlay.displayName;

/** Per open dialog, where focus can go once it closes: its opener, what is around that, and what is behind a dialog it was in. */
const placesBehind = new Map<string, HTMLElement[]>();
/** The same of a dialog that just left the page, until it has given focus back. */
let leaving: HTMLElement[] = [];

function placesAroundFocus(): HTMLElement[] {
  const places: HTMLElement[] = [];
  if (typeof document === "undefined") return places;
  for (let el = document.activeElement as HTMLElement | null; el && el !== document.body; el = el.parentElement) {
    places.push(el);
    const behind = placesBehind.get(el.dataset?.dialog ?? "");
    if (behind) return [...places, ...behind];
  }
  // A closing dialog, such as the palette whose command opens this one, has dropped focus and not given it back yet.
  return places.length > 0 ? places : ([...placesBehind.values()].at(-1) ?? leaving);
}

/** Focuses the first of these places that is still there and visible, else the main heading: never nothing, which is <body>. */
function focusBack(places: readonly HTMLElement[]) {
  const heading = document.querySelector<HTMLElement>("main h1") ?? document.querySelector<HTMLElement>("h1");
  for (const place of heading ? [...places, heading] : places) {
    if (!place.isConnected) continue;
    place.focus({ preventScroll: place !== places[0] });
    if (document.activeElement === place) return;
    // With a tabindex of its own it would have taken focus, unless it is hidden.
    if (place === places[0] || place.hasAttribute("tabindex")) continue;
    // A container takes focus only while it is asked to.
    place.tabIndex = -1;
    place.focus({ preventScroll: true });
    if (document.activeElement !== place) {
      place.removeAttribute("tabindex");
      continue;
    }
    place.addEventListener("blur", () => place.removeAttribute("tabindex"), { once: true });
    return;
  }
}

type DialogContentProps = React.ComponentProps<typeof DialogPrimitive.Content> & { hideClose?: boolean; closeLabel?: string };

/** Mounted only while the dialog is open. */
function OpenDialogContent({ className, children, hideClose, closeLabel = "Close", onCloseAutoFocus, ...props }: DialogContentProps) {
  const id = React.useId();
  // Read while rendering: a child with autoFocus has focus before any effect or callback of Radix runs.
  const [places] = React.useState(placesAroundFocus);
  React.useEffect(() => {
    placesBehind.set(id, places);
    return () => {
      placesBehind.delete(id);
      leaving = places;
    };
  }, [id, places]);

  // Most dialogs open without a DialogTrigger, and Radix then drops focus on close.
  const goBack: typeof onCloseAutoFocus = (e) => {
    leaving = [];
    onCloseAutoFocus?.(e);
    if (e.defaultPrevented) return;
    e.preventDefault();
    // What closed the dialog can have put focus elsewhere already, such as in the chat or in another dialog.
    if (document.activeElement && document.activeElement !== document.body) return;
    focusBack(places);
  };
  return (
    <DialogPrimitive.Content
      data-dialog={id}
      onCloseAutoFocus={goBack}
      className={cn(
        "card-elevated fixed left-[50%] top-[50%] z-50 grid w-full max-w-lg translate-x-[-50%] translate-y-[-50%] gap-4 border border-[var(--border-strong)] bg-popover p-6 text-popover-foreground shadow-[var(--fuse-card-shadow)] duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[state=closed]:slide-out-to-left-1/2 data-[state=closed]:slide-out-to-top-[48%] data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-top-[48%] sm:rounded-[14px]",
        className,
      )}
      {...props}
    >
      {children}
      {!hideClose && (
        <DialogPrimitive.Close className="absolute right-4 top-4 rounded-md border border-transparent p-1 text-muted-foreground opacity-80 ring-offset-background transition-all hover:border-[var(--border-subtle)] hover:bg-accent hover:text-foreground hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:pointer-events-none data-[state=open]:bg-accent data-[state=open]:text-muted-foreground">
          <X className="h-4 w-4" />
          <span className="sr-only">{closeLabel}</span>
        </DialogPrimitive.Close>
      )}
    </DialogPrimitive.Content>
  );
}

const DialogContent = (props: DialogContentProps) => (
  <DialogPortal>
    <DialogOverlay />
    <OpenDialogContent {...props} />
  </DialogPortal>
);
DialogContent.displayName = DialogPrimitive.Content.displayName;

const DialogHeader = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn("flex flex-col space-y-1.5 text-center sm:text-left", className)} {...props} />
);
DialogHeader.displayName = "DialogHeader";

const DialogFooter = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn("flex flex-col-reverse sm:flex-row sm:justify-end sm:space-x-2", className)}
    {...props}
  />
);
DialogFooter.displayName = "DialogFooter";

const DialogTitle = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    className={cn("text-lg font-semibold leading-none tracking-tight", className)}
    {...props}
  />
));
DialogTitle.displayName = DialogPrimitive.Title.displayName;

const DialogDescription = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Description
    ref={ref}
    className={cn("text-sm text-muted-foreground", className)}
    {...props}
  />
));
DialogDescription.displayName = DialogPrimitive.Description.displayName;

export {
  Dialog,
  DialogPortal,
  DialogOverlay,
  DialogClose,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
};
