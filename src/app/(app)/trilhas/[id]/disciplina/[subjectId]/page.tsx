import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth/session";
import { TOPIC_STATUS_LABEL } from "@/lib/labels";

export default async function SubjectPage({ params }: { params: Promise<{ id: string; subjectId: string }> }) {
  const session = await requireSession();
  const { id, subjectId } = await params;
  const subject = await prisma.studySubject.findFirst({
    where: { id: subjectId, trailId: id, trail: { userId: session.id } },
    include: { modules: { include: { topics: true } } },
  });
  if (!subject) notFound();
  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold">{subject.name}</h2>
      {subject.modules.map((mod) => (
        <section key={mod.id} className="card p-4">
          <h3 className="font-medium">{mod.title}</h3>
          <ul className="mt-2 space-y-2">
            {mod.topics.map((topic) => (
              <li key={topic.id}>
                <Link href={`/estudar/${topic.id}`} className="text-sm hover:text-primary">
                  {topic.title} · {TOPIC_STATUS_LABEL[topic.status]}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
