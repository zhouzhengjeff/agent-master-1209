import { Link } from 'react-router-dom'
import { FileQuestion } from 'lucide-react'
import { Button } from '@/components/ui/button'

/** 404 页面：登录态下直达未知路径时渲染（不再是"页面开发中..."占位） */
export default function NotFound() {
  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-4 bg-gray-50 px-4">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-gray-100">
        <FileQuestion className="h-8 w-8 text-gray-400" />
      </div>
      <div className="text-center">
        <div className="text-lg font-semibold text-gray-900">404 页面不存在</div>
        <p className="mt-1 max-w-[40ch] text-sm text-gray-500">请检查地址是否正确，或返回工作台</p>
      </div>
      <Button asChild>
        <Link to="/">返回工作台</Link>
      </Button>
    </div>
  )
}
