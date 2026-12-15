import type { Tutorial } from "@/models/tutorial";

export const tutorialView = (t: InstanceType<typeof Tutorial>) => ({
  id: String(t._id),
  service: t.service,
  title: t.title,
  url: t.url,
  videoId: t.videoId,
  order: t.order,
  enabled: t.enabled,
});
