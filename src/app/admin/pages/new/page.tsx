import { AdminPageEditor } from "@/components/admin-page-editor";

export default function AdminPageCreate() {
  return (
    <section className="space-y-4">
      <h1 className="font-title text-2xl text-amber-200">Create page</h1>
      <AdminPageEditor mode="create" />
    </section>
  );
}