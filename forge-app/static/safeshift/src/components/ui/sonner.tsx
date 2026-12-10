import { useTheme } from "@/lib/theme"
import { Toaster as Sonner, type ToasterProps } from "sonner"
import { CircleCheckIcon, InfoIcon, TriangleAlertIcon, OctagonXIcon, Loader2Icon } from "lucide-react"

const Toaster = ({ ...props }: ToasterProps) => {
  const theme = useTheme()

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      className="toaster group"
      icons={{
        success: (
          <span className="grid size-7 place-items-center rounded-[9px] bg-brand text-brand-ink">
            <CircleCheckIcon className="size-3.5" strokeWidth={2.6} />
          </span>
        ),
        info: (
          <InfoIcon className="size-4" />
        ),
        warning: (
          <TriangleAlertIcon className="size-4" />
        ),
        error: (
          <OctagonXIcon className="size-4" />
        ),
        loading: (
          <Loader2Icon className="size-4 animate-spin" />
        ),
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "var(--radius)",
          "--width": "400px",
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          // SafeShift "Pulse" toast styling
          toast:
            "cn-toast min-w-[380px]! gap-3! rounded-[14px]! border-line-strong! bg-s2! py-3! pr-4! pl-3! font-sans! text-[13.5px]! shadow-float!",
          title: "font-semibold! text-foreground!",
          description: "text-xs! text-muted-foreground!",
          icon: "size-7! m-0!",
          actionButton:
            "ml-auto! h-7! rounded-md! bg-transparent! px-2! text-[12.5px]! font-semibold! text-brand! hover:bg-brand-soft!",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
