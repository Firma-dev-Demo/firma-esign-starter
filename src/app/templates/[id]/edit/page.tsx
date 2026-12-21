import { Suspense } from "react";
import Link from "next/link";
import { clientForCustomer } from "@/lib/tenant";
import { TemplateEditor } from "./template-editor";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ customer?: string }> };

// Part 2: the server creates a short-lived JWT for one template.
// The browser gets the JWT, never the API key.
// Part 5: ?customer=<id> mints the JWT with that customer's workspace key. A JWT for one
// customer's template cannot open another customer's template.
async function Editor({ params, searchParams }: Props) {
  const { id } = await params;
  const { customer } = await searchParams;
  const client = await clientForCustomer(customer);
  const { token } = await client.jwtManagement.generateTemplateToken({ companies_workspaces_templates_id: id });
  return <TemplateEditor templateId={id} jwt={token} />;
}

async function BackLink({ searchParams }: Pick<Props, "searchParams">) {
  const { customer } = await searchParams;
  return (
    <Link href={customer ? `/customers/${customer}` : "/"} className="underline">
      Back
    </Link>
  );
}

export default function EditTemplatePage(props: Props) {
  return (
    <main className="flex h-screen flex-col font-sans">
      <div className="border-b px-6 py-3 text-sm">
        <Suspense fallback={null}>
          <BackLink searchParams={props.searchParams} />
        </Suspense>
      </div>
      <Suspense fallback={<p className="p-6 text-sm text-zinc-500">Loading the template editor...</p>}>
        <Editor {...props} />
      </Suspense>
    </main>
  );
}
