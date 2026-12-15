// Domain types used by the stores and pages (camelCase shapes the UI works
// with; the stores map them to/from the snake_case database rows).

export type Gender = "M" | "F";
export type LifeStatus = "alive" | "deceased";

export interface Member {
  id: number;
  name: string;
  nickname: string;
  gender: Gender;
  /** From the birthdate when known, otherwise the stored value. */
  age: number;
  gen: number;
  role: string;
  branch: string;
  village: string;
  district: string;
  province: string;
  address: string;
  status: LifeStatus;
  /** "-" when unknown or not visible to this user. */
  phone: string;
  photo: string | null;
  /** Father (lineage parent), members.parent_id. */
  parent?: number;
  note?: string;
  birthdate?: string;
  category?: string;
  position?: string;
  /** Ids this member is a parent of (as father or mother). */
  children: number[];
  /** Spouse ids. */
  spouse: number[];
  /** Ids of father and mother. */
  parents: number[];
}

/** Fields accepted when creating/updating a member, plus relation edits. */
export type MemberInput = Partial<Omit<Member, "id" | "children" | "spouse" | "parents">> & {
  mother?: number | null;
  spouses?: number[];
};

export interface ClanEvent {
  id: number;
  title: string;
  category: string;
  status: string;
  description: string;
  date: string;
  time: string;
  location: string;
  organizer: string;
  attendees: number;
  budget: number;
  spent: number;
  contributions: number;
  expectedPerMember: number;
  tags: string[];
  cover: string;
  colorA: string;
  colorB: string;
}

export type TxDirection = "income" | "expense";

export interface Transaction {
  id: string;
  createdAt: number;
  date: string;
  direction: TxDirection;
  amount: number;
  description: string;
  eventId?: number | null;
  eventTitle: string;
  category?: string;
  memberId?: number | null;
  type: string;
  contributor: string;
  method: string;
  note: string;
}

export interface FundMember {
  id: string;
  memberId: number;
  joinedAt: string;
  status: string;
  note: string;
  createdAt: number;
  updatedAt: number;
}

/** Leader / elder rows: real columns plus free-form UI extras kept in JSONB `data`. */
export interface PersonRecord {
  id: number;
  name: string;
  position: string;
  department: string;
  branch: string;
  phone: string;
  photo: string | null;
  bio: string;
  memberId?: number;
  displayOrder: number;
  active: boolean;
  personType: string;
  createdAt: string | null;
  updatedAt: string | null;
  [extra: string]: unknown;
}

export type Leader = PersonRecord;

export interface ElderRecord extends PersonRecord {
  age?: number;
  note: string;
}

export interface NewsItem {
  id: number;
  title: string;
  summary: string;
  content: string;
  category: string;
  author: string;
  date: string;
  tags: string[];
  views: number;
  comments: number;
  pinned: boolean;
  featured: boolean;
  urgent: boolean;
  image: string | null;
  draft?: boolean;
}

export interface GalleryItem {
  id: number;
  url: string;
  name: string;
  path: string | null;
}
