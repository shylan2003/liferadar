/**
 * 页面顶部标题组件
 */
interface PageHeaderProps {
  icon: string
  title: string
  subtitle: string
  actions?: React.ReactNode
}

export default function PageHeader({ icon, title, subtitle, actions }: PageHeaderProps) {
  return (
    <div className="flex items-center justify-between mb-6">
      <div>
        <h2 className="text-3xl font-bold mb-1">
          {icon} {title}
        </h2>
        <p className="text-blue-200/70">{subtitle}</p>
      </div>
      {actions && <div className="flex gap-3">{actions}</div>}
    </div>
  )
}