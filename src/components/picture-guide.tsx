import { Expand } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

export function PictureGuide({ title, image, alt, note }: { title: string; image: string; alt: string; note: string }) {
  return (
    <section aria-label={title} className="my-5 text-start">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="text-lg font-bold">{title}</h2>
        <Dialog>
          <DialogTrigger asChild>
            <Button variant="ghost" size="sm" aria-label={`Enlarge ${title}`}><Expand className="size-4" />Enlarge</Button>
          </DialogTrigger>
          <DialogContent className="max-h-[90svh] w-[calc(100%-1rem)] max-w-5xl overflow-y-auto rounded-lg p-4">
            <DialogTitle className="pe-8">{title}</DialogTitle>
            <DialogDescription>{note}</DialogDescription>
            <div className="overflow-x-auto rounded-lg">
              <img src={image} alt={alt} width={1536} height={1024} className="h-auto w-full min-w-[640px]" />
            </div>
          </DialogContent>
        </Dialog>
      </div>
      <img src={image} alt={alt} width={1536} height={1024} loading="lazy" className="h-auto w-full rounded-lg border" />
      <p className="mt-2 text-xs text-muted-foreground">{note}</p>
    </section>
  );
}