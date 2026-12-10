import { Eyebrow } from "./Eyebrow"

export function PageHead({ eyebrow, title, sub, right }: { eyebrow: string; title: React.ReactNode; sub?: string; right?: React.ReactNode }) {
  return (
    <div className="mb-6 flex items-end justify-between gap-6">
      <div>
        <Eyebrow>{eyebrow}</Eyebrow>
        <h1 className="mt-2 text-[32px] leading-tight font-bold tracking-[-0.04em]">{title}</h1>
        {sub && <p className="mt-2 text-[15px] text-text-2">{sub}</p>}
      </div>
      {right}
    </div>
  )
}
