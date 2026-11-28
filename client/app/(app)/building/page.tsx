import { redirect } from "next/navigation";
import { z } from "zod";
import { JobStatus } from "@/components/building/job-status";
import { chip, h1 } from "@/lib/ui";

export default async function BuildingPage({ searchParams }: PageProps<"/building">) {
  const job = z.uuid().safeParse((await searchParams).job);
  if (!job.success) redirect("/samples");
  return (
    <div className="mesh-ember grain grid min-h-[70vh] place-items-center rounded-panel px-4 py-16">
      <div className="w-full max-w-xl rounded-card border border-white/70 bg-white/75 p-8 text-center shadow-lift backdrop-blur-xl sm:p-10">
        <span className={chip}>{"// step 3 of 6 //"}</span>
        <h1 className={`${h1} mt-4`}>Building your profile</h1>
        <p className="mx-auto mt-4 max-w-md text-muted">
          We read each sample, find the patterns you repeat, and keep only rules we can back with your own words. Usually about a minute. You can leave this page and come back.
        </p>
        <JobStatus jobId={job.data} />
      </div>
    </div>
  );
}
