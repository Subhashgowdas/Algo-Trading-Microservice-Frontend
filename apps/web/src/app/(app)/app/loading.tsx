import { Skeleton } from '@algotrade/ui/skeleton';

export default function Loading() {
  return (
    <div className="mx-auto grid max-w-5xl gap-4" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-7 w-40" />
      <Skeleton className="h-48" />
    </div>
  );
}
