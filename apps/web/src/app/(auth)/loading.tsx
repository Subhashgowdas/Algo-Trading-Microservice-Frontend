import { Skeleton } from '@algotrade/ui/skeleton';

export default function Loading() {
  return (
    <div className="grid w-full max-w-[440px] gap-6" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-10 w-56" />
      <Skeleton className="h-5 w-72" />
      <Skeleton className="h-12" />
      <Skeleton className="h-12" />
      <Skeleton className="h-[50px] rounded-full" />
    </div>
  );
}
