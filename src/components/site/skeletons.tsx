import { cn } from "@/lib/utils";

/**
 * Grey shapes shown at once while a page waits for the server (pets and home
 * read from Buloo, which can take a few seconds). Same outline as the real page
 * so nothing jumps when it arrives.
 */
const Bone = ({ className }: { className?: string }) => <div className={cn("animate-pulse bg-line/70 motion-reduce:animate-none", className)} />;

export function HomeSkeleton() {
  return (
    <div aria-busy="true" className="mx-auto mt-2 max-w-[1200px] px-4 lg:px-8">
      <Bone className="h-10 w-48 rounded-xl" />
      <div className="mt-5 flex gap-3">
        {[0, 1, 2].map((i) => (
          <Bone key={i} className="size-16 rounded-full" />
        ))}
      </div>
      <div className="mt-6 grid gap-3 lg:grid-cols-2 lg:gap-6">
        <Bone className="h-32 rounded-3xl" />
        <Bone className="h-32 rounded-3xl" />
      </div>
    </div>
  );
}

export function PetsListSkeleton() {
  return (
    <div aria-busy="true" className="mx-auto w-full max-w-[640px] px-4 pb-10 pt-4">
      <Bone className="mb-4 h-11 w-40 rounded-xl" />
      <div className="grid gap-2.5">
        {[0, 1, 2].map((i) => (
          <Bone key={i} className="h-24 rounded-3xl" />
        ))}
      </div>
    </div>
  );
}

export function PetSkeleton() {
  return (
    <div aria-busy="true" className="mx-auto w-full max-w-[640px] px-4 pb-10 pt-3">
      <Bone className="mb-2 h-11 w-28 rounded-full" />
      <div className="flex items-center gap-4">
        <Bone className="size-24 rounded-full" />
        <div className="grid gap-2">
          <Bone className="h-8 w-36 rounded-xl" />
          <Bone className="h-4 w-48 rounded-lg" />
        </div>
      </div>
      <Bone className="mt-6 h-20 rounded-2xl" />
      <Bone className="mt-5 h-12 rounded-full" />
      <Bone className="mt-3 h-56 rounded-3xl" />
    </div>
  );
}
