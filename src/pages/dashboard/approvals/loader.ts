import {
  fetchApprovalFlows,
  fetchMyApprovals,
  type Approval,
  type ApprovalFlow,
} from "@/services/approvals"
import { fetchRoles } from "@/services/roles"
import { fetchUsers } from "@/services/users"

export async function inboxLoader(): Promise<Approval[]> {
  return fetchMyApprovals()
}

type Choice = { value: string; label: string }

export type FlowsData = {
  flows: ApprovalFlow[]
  roles: Choice[]
  users: Choice[]
}

export async function flowsLoader(): Promise<FlowsData> {
  // Roles and users fill the step pickers; someone who may set flows up but
  // not list them still sees the flows.
  const [flows, roles, users] = await Promise.all([
    fetchApprovalFlows(),
    fetchRoles({ page: 1, limit: 100 })
      .then((page) =>
        page.data.map((r) => ({ value: r.uniqueId, label: r.name }))
      )
      .catch(() => []),
    fetchUsers({ page: 1, limit: 100 }, { isActive: true })
      .then((page) =>
        page.data.map((u) => ({
          value: u.uniqueId,
          label: `${u.firstName} ${u.lastName}`.trim() || u.email,
        }))
      )
      .catch(() => []),
  ])
  return { flows, roles, users }
}
