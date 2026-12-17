
import AdminNavbar from "./AdminNavbar"
import AdminSidebar from "./AdminSidebar"
import { Outlet } from "react-router-dom"

const AdminLayout = () => {
    return (
        <div className="flex min-h-screen flex-col bg-slate-50">
            <AdminNavbar />
            <div className="flex flex-1 flex-col items-stretch overflow-y-auto sm:flex-row sm:items-start">
                <AdminSidebar />
                <main className="min-w-0 flex-1 p-5 lg:pl-12 lg:pt-12">
                    <Outlet />
                </main>
            </div>
        </div>
    )
}

export default AdminLayout