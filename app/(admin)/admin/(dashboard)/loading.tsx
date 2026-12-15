import LoadingSpinner from '@/components/LoadingSpinner';

export default function AdminDashboardLoading() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center" role="status" aria-label="正在加载">
      <LoadingSpinner size={36} label="正在加载" />
    </div>
  );
}
