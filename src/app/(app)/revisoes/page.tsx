import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth/session";
import { formatDateTime } from "@/lib/format";
import { rateReviewAction } from "@/lib/actions/study";
import { Button } from "@/components/ui/button";
import type { ReviewRating } from "@prisma/client";

const RATINGS: Array<[ReviewRating, string]> = [
  ["VERY_EASY", "Muito fácil"],
  ["EASY", "Fácil"],
  ["REGULAR", "Regular"],
  ["HARD", "Difícil"],
  ["FORGOT", "Não lembro"],
];

type ReviewItem = {
  id: string;
  dueAt: Date;
  status: string;
  topic: { title: string; module: { subject: { name: string } } };
};

function ReviewList({ title, items }: { title: string; items: ReviewItem[] }) {
  return (
    <section className="card p-4">
      <h2 className="font-semibold">{title}</h2>
      {items.length === 0 ? (
        <p className="mt-2 text-sm text-muted">Nada por aqui.</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {items.map((item) => (
            <li key={item.id} className="rounded-lg border border-border p-3">
              <p className="font-medium">{item.topic.title}</p>
              <p className="text-sm text-muted">
                {item.topic.module.subject.name} · {formatDateTime(item.dueAt)}
              </p>
              {item.status === "PENDING" && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {RATINGS.map(([value, label]) => (
                    <form key={value} action={rateReviewAction.bind(null, item.id, value)}>
                      <Button size="sm" variant="outline" type="submit">
                        {label}
                      </Button>
                    </form>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default async function ReviewsPage() {
  const session = await requireSession();
  const startToday = new Date();
  startToday.setHours(0, 0, 0, 0);
  const endToday = new Date();
  endToday.setHours(23, 59, 59, 999);

  const reviews = await prisma.review.findMany({
    where: { userId: session.id },
    include: { topic: { include: { module: { include: { subject: true } } } } },
    orderBy: { dueAt: "asc" },
  });
  const overdue = reviews.filter((item) => item.status === "PENDING" && item.dueAt < startToday);
  const today = reviews.filter((item) => item.status === "PENDING" && item.dueAt >= startToday && item.dueAt <= endToday);
  const upcoming = reviews.filter((item) => item.status === "PENDING" && item.dueAt > endToday);
  const history = reviews.filter((item) => item.status === "COMPLETED");

  return (
    <div className="grid gap-4">
      <ReviewList title="Revisões de hoje" items={today} />
      <ReviewList title="Atrasadas" items={overdue} />
      <ReviewList title="Próximas" items={upcoming} />
      <ReviewList title="Histórico" items={history} />
    </div>
  );
}
