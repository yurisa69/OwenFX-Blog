import LoadingSpinner from '@/components/LoadingSpinner';

export default function AdminDashboardLoading() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center" role="status" aria-label="正在加载">
      <style>{`@keyframes admin-loading-delayed{from{opacity:0}to{opacity:1}}`}</style>
      <span style={{ opacity: 0, animation: 'admin-loading-delayed .25s ease .35s forwards' }}>
        <LoadingSpinner size={36} label="正在加载" />
      </span>
    </div>
  );
}
