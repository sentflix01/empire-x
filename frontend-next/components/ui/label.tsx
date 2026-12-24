// @ts-check
import * as React from "react"
import * as LabelPrimitive from "@radix-ui/react-label"
import { cva } from "class-variance-authority";

import { cn } from "@/lib/utils"

const labelVariants = cva(
  "text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
)

type LabelProps = React.LabelHTMLAttributes<HTMLLabelElement> & {
  className?: string
}

const Label = React.forwardRef<HTMLLabelElement, LabelProps>(({ className, ...props }, ref) => (
  <LabelPrimitive.Root ref={ref} className={cn(labelVariants(), className)} {...props} />
))
Label.displayName = "Label"

/**
 * The caption of a group of controls (colour swatches, picker grids, image
 * uploads): looks like a Label but is not a <label>, which may only name one
 * control. Give it an id and put role="group" aria-labelledby={id} on the
 * group (audit NB-326, WCAG 1.3.1).
 */
const GroupLabel = React.forwardRef<HTMLSpanElement, React.HTMLAttributes<HTMLSpanElement>>(({ className, ...props }, ref) => (
  <span ref={ref} className={cn(labelVariants(), "block", className)} {...props} />
))
GroupLabel.displayName = "GroupLabel"

export { Label, GroupLabel }

