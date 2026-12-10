import { Settings2 } from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

export function AdminScreen() {
  return (
    <main className="relative z-[1] mx-auto max-w-[880px] px-8 pt-12 pb-24">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Settings2 className="size-4 text-brand" /> SafeShift setup</CardTitle>
          <CardDescription>Setup coming in step 04.</CardDescription>
        </CardHeader>
        <CardContent />
      </Card>
    </main>
  )
}
