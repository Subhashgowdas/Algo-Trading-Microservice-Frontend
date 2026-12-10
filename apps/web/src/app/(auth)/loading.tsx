import { Skeleton } from '@algotrade/ui/skeleton';

export default function Loading() {
  return (
    <div className="grid w-full max-w-sm gap-6" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-7 w-40" />
      <Skeleton className="h-64" />
    </div>
  );
}
