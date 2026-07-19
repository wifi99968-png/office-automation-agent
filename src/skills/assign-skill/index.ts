/**
 * 分配Skill - 任务智能分配与状态跟踪
 * @module skills/assign-skill
 */

import { getDb } from '../../db';
import * as logger from '../../utils/logger';

export interface Task {
  id: string;
  title: string;
  description?: string;
  assignee: string;
  status: 'pending' | 'in_progress' | 'done';
  priority: 'high' | 'medium' | 'low';
  deadline: string | null;
  createdAt: string;
  source: string;
}

export interface TeamMember {
  id: string;
  name: string;
  role: string;
  currentLoad: number;
}

const MODULE = 'AssignSkill';

/**
 * 获取团队成员列表及当前负载
 */
export async function getTeamMembers(): Promise<TeamMember[]> {
  logger.info(MODULE, '获取团队成员负载');
  const db = await getDb();
  const rows = await db.all(`
    SELECT m.id, m.name, m.role,
           COUNT(CASE WHEN t.status IN ('pending', 'in_progress') THEN 1 END) as current_load
    FROM team_members m
    LEFT JOIN tasks t ON m.id = t.assignee
    GROUP BY m.id, m.name, m.role
  `);

  return rows.map(r => ({
    id: r.id as string,
    name: r.name as string,
    role: r.role as string,
    currentLoad: (r.current_load as number) || 0
  }));
}

/**
 * 根据负载选择分配对象
 */
export function selectAssigneeByLoad(members: TeamMember[]): string {
  if (members.length === 0) {
    throw new Error('没有可用的团队成员');
  }
  const sorted = [...members].sort((a, b) => a.currentLoad - b.currentLoad);
  return sorted[0].id;
}

/**
 * 轮询分配
 */
export function selectAssigneeRoundRobin(members: TeamMember[], lastIndex: number): [string, number] {
  if (members.length === 0) {
    throw new Error('没有可用的团队成员');
  }
  const nextIndex = (lastIndex + 1) % members.length;
  return [members[nextIndex].id, nextIndex];
}

/**
 * 创建任务并分配
 */
export async function createTask(
  task: Omit<Task, 'id' | 'createdAt' | 'assignee' | 'status'>,
  strategy: 'load' | 'round_robin' = 'load'
): Promise<Task> {
  logger.info(MODULE, `创建任务: ${task.title}`);
  const db = await getDb();

  const members = await getTeamMembers();
  let assigneeId: string;

  if (strategy === 'load') {
    assigneeId = selectAssigneeByLoad(members);
  } else {
    const lastIndex = 0; // 简化：实际应从配置读取
    [assigneeId] = selectAssigneeRoundRobin(members, lastIndex);
  }

  const newTask: Task = {
    id: `task-${Date.now()}`,
    title: task.title,
    description: task.description,
    assignee: assigneeId,
    status: 'pending',
    priority: task.priority,
    deadline: task.deadline,
    createdAt: new Date().toISOString(),
    source: task.source
  };

  await db.run(
    `INSERT INTO tasks (id, title, description, assignee, status, priority, deadline, created_at, source)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [newTask.id, newTask.title, newTask.description, newTask.assignee,
     newTask.status, newTask.priority, newTask.deadline, newTask.createdAt, newTask.source]
  );

  logger.info(MODULE, `任务已分配给: ${assigneeId}`);
  return newTask;
}

/**
 * 从会议纪要行动项批量创建任务
 */
export async function createTasksFromActionItems(
  actionItems: Array<{ task: string; assignee: string; deadline: string | null }>,
  source: string
): Promise<Task[]> {
  const tasks: Task[] = [];
  const db = await getDb();

  // 查询所有成员
  const members = await getTeamMembers();
  const memberMap = new Map(members.map(m => [m.name, m.id]));

  for (const item of actionItems) {
    // 尝试匹配成员姓名到ID
    let assigneeId = memberMap.get(item.assignee);
    if (!assigneeId) {
      // 未匹配到，使用负载最低分配
      assigneeId = selectAssigneeByLoad(await getTeamMembers());
    }

    const newTask: Task = {
      id: `task-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      title: item.task,
      description: `来自: ${source}`,
      assignee: assigneeId,
      status: 'pending',
      priority: 'medium',
      deadline: item.deadline,
      createdAt: new Date().toISOString(),
      source
    };

    await db.run(
      `INSERT INTO tasks (id, title, description, assignee, status, priority, deadline, created_at, source)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [newTask.id, newTask.title, newTask.description, newTask.assignee,
       newTask.status, newTask.priority, newTask.deadline, newTask.createdAt, newTask.source]
    );

    tasks.push(newTask);
  }

  logger.info(MODULE, `从纪要创建 ${tasks.length} 个任务`);
  return tasks;
}

/**
 * 更新任务状态
 */
export async function updateTaskStatus(taskId: string, status: Task['status']): Promise<void> {
  logger.info(MODULE, `更新任务状态: ${taskId} -> ${status}`);
  const db = await getDb();
  await db.run(
    `UPDATE tasks SET status = ?, updated_at = ? WHERE id = ?`,
    [status, new Date().toISOString(), taskId]
  );
}

/**
 * 获取任务列表
 */
export async function listTasks(filter?: { assignee?: string; status?: Task['status'] }): Promise<Task[]> {
  logger.info(MODULE, '查询任务列表');
  const db = await getDb();

  let sql = `SELECT * FROM tasks WHERE 1=1`;
  const params: (string | undefined)[] = [];

  if (filter?.assignee) {
    sql += ` AND assignee = ?`;
    params.push(filter.assignee);
  }
  if (filter?.status) {
    sql += ` AND status = ?`;
    params.push(filter.status);
  }

  sql += ` ORDER BY created_at DESC`;

  const rows = await db.all(sql, params);
  return rows.map(r => ({
    id: r.id,
    title: r.title,
    description: r.description,
    assignee: r.assignee,
    status: r.status,
    priority: r.priority,
    deadline: r.deadline,
    createdAt: r.created_at,
    source: r.source
  })) as Task[];
}

/**
 * 获取成员负载统计
 */
export async function getMemberLoadStats(): Promise<Array<{ memberId: string; name: string; pending: number; inProgress: number; done: number }>> {
  const db = await getDb();
  const rows = await db.all(`
    SELECT
      m.id as member_id,
      m.name,
      COUNT(CASE WHEN t.status = 'pending' THEN 1 END) as pending,
      COUNT(CASE WHEN t.status = 'in_progress' THEN 1 END) as in_progress,
      COUNT(CASE WHEN t.status = 'done' THEN 1 END) as done
    FROM team_members m
    LEFT JOIN tasks t ON m.id = t.assignee
    GROUP BY m.id, m.name
  `);

  return rows.map(r => ({
    memberId: r.member_id as string,
    name: r.name as string,
    pending: (r.pending as number) || 0,
    inProgress: (r.in_progress as number) || 0,
    done: (r.done as number) || 0
  }));
}
