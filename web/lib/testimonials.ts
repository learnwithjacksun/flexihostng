/**
 * Customer testimonials for the landing page. The section stays hidden while this list is empty.
 * Only add real quotes from customers who agreed to be featured.
 *
 * Example:
 *   { quote: "Got my WhatsApp code in seconds.", name: "Ada O.", role: "Social media manager, Lagos" }
 */
export type Testimonial = {
  quote: string;
  name: string;
  role?: string;
  /** Optional photo under /public, e.g. "/landing/testimonials/ada.jpg". */
  avatar?: string;
};

export const testimonials: Testimonial[] = [];
