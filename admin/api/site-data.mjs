import { projectIcons } from "../../assets/projects.mjs";

const byId = id => document.getElementById(id);
const pointFields = ["per_correct", "completion", "checkin", "streak_bonus"];
const keyPermission = "manage_keys";
const managePermission = "manage";
const accountAccess = member => member.permissions.includes(keyPermission) ? keyPermission
  : member.permissions.includes(managePermission) ? managePermission : "student";
const accessPermissions = access => ({ student: [], manage: [managePermission], manage_keys: [managePermission, keyPermission] })[access];
const accessName = { student: "学习账号", manage: "管理", manage_keys: "管理、密钥管理" };
const projectName = project => project.name_zh + " · " + project.name_en;

function node(tag, text = "", className = "") {
  const element = document.createElement(tag);
  element.textContent = text;
  element.className = className;
  return element;
}

function setOptions(select, label, options) {
  const prior = select.value;
  select.replaceChildren(new Option(label, ""), ...options);
  select.value = options.some(option => option.value === prior) ? prior : "";
}

export function initSiteData({ save, getHistory, openPoints }) {
  const projectForm = byId("project-form");
  const deleteProject = byId("delete-project");
  const accountForm = byId("new-account");
  const permissionForm = byId("permission-form");
  const rulesForm = byId("member-rules-form");
  const historyForm = byId("history-form");
  const historyStatus = byId("point-balance");
  const historyMore = byId("history-more");
  let projects = new Map();
  let branches = new Map();
  let editing = null;
  let members = new Map();
  let memberRules = new Map();
  let defaults = {};
  let historyRequest = 0;
  let historyNext = null;
  let canSetPermissions = false;

  projectForm.elements.icon.replaceChildren(...Object.entries(projectIcons).map(([id, label]) => new Option(label, id)));

  function parentOptions() {
    const options = [];
    function append(parent, depth) {
      for (const project of branches.get(parent) ?? []) {
        if (project.id === editing) continue;
        options.push(new Option("　".repeat(depth) + projectName(project), project.id));
        append(project.id, depth + 1);
      }
    }
    append(null, 0);
    setOptions(projectForm.elements.parent_id, "顶级项目", options);
  }

  function projectEditor(project) {
    editing = project?.id ?? null;
    projectForm.reset();
    const fields = projectForm.elements;
    fields.id.readOnly = !!project;
    parentOptions();
    if (project) {
      for (const name of ["id", "parent_id", "icon", "name_zh", "name_en", "description", "description_en"]) {
        fields[name].value = project[name] ?? "";
      }
    }
    byId("project-form-heading").textContent = project ? "编辑项目" : "添加项目";
    deleteProject.hidden = !project;
    deleteProject.disabled = branches.has(editing);
    byId("project-delete-note").hidden = !project || !deleteProject.disabled;
    for (const button of byId("project-tree").querySelectorAll("[data-project]")) {
      if (button.dataset.project === editing) button.setAttribute("aria-current", "true");
      else button.removeAttribute("aria-current");
    }
  }

  function projectList(parent) {
    const list = node("ul", "", "project-branch");
    for (const project of branches.get(parent) ?? []) {
      const entry = node("li");
      const button = node("button", projectName(project), "secondary project-item");
      button.type = "button";
      button.dataset.project = project.id;
      if (project.id === editing) button.setAttribute("aria-current", "true");
      const meta = node("small", project.id + " · " + projectIcons[project.icon], "token-meta");
      button.append(meta);
      button.onclick = () => {
        projectEditor(project);
        projectForm.elements.name_zh.focus();
      };
      entry.append(button);
      if (branches.has(project.id)) entry.append(projectList(project.id));
      list.append(entry);
    }
    return list;
  }

  byId("new-project").onclick = () => {
    projectEditor();
    projectForm.elements.id.focus();
  };
  projectForm.onsubmit = async event => {
    event.preventDefault();
    const selected = editing;
    const fields = Object.fromEntries(new FormData(projectForm));
    const saved = await save(event.submitter, {
      ...fields, action: selected ? "updateProject" : "createProject", parent_id: fields.parent_id || null
    }, "已保存项目。");
    if (saved && editing === selected) projectEditor(projects.get(fields.id));
  };
  deleteProject.onclick = async () => {
    const project = projects.get(editing);
    if (project && confirm("删除「" + projectName(project) + "」？")) {
      const saved = await save(deleteProject, { action: "deleteProject", id: project.id }, "已删除项目。");
      if (saved && editing === project.id) projectEditor();
    }
  };

  function accountList() {
    const list = byId("member-list");
    list.replaceChildren();
    if (!members.size) list.textContent = "还没有账号。";
    for (const member of members.values()) {
      const item = node("li", "", "list-heading");
      const info = node("div");
      info.append(node("strong", member.name), node("p", member.id, "token-meta account-id"),
        node("p", accessName[accountAccess(member)] + " · " + member.balance + " 分", "token-meta"));
      const points = node("button", "查看积分", "secondary");
      points.type = "button";
      points.setAttribute("aria-label", "查看 " + member.name + " 的积分");
      points.onclick = () => {
        rulesForm.elements.id.value = historyForm.elements.id.value = member.id;
        fillMemberRules();
        openPoints();
        loadHistory();
      };
      item.append(info, points);
      list.append(item);
    }
  }

  function passwordLength() {
    const admin = canSetPermissions && accountForm.elements.access.value !== "student";
    accountForm.elements.password.minLength = admin ? 12 : 8;
    byId("password-length").textContent = admin ? "管理账号密码至少 12 位。" : "学习账号密码至少 8 位。";
  }

  function fillPermissionForm() {
    const member = members.get(permissionForm.elements.id.value);
    permissionForm.elements.access.value = member ? accountAccess(member) : "student";
    permissionForm.querySelector("[type=submit]").disabled = !member || !canSetPermissions;
  }

  accountForm.elements.access.onchange = passwordLength;
  accountForm.onsubmit = async event => {
    event.preventDefault();
    const { name, password, access } = Object.fromEntries(new FormData(accountForm));
    const permissions = canSetPermissions ? accessPermissions(access) : [];
    if (await save(event.submitter, { action: "createAccount", name, password, permissions }, "已创建账号。")) {
      accountForm.reset();
      passwordLength();
    }
  };
  const resetForm = byId("reset-password-form");
  resetForm.onsubmit = async event => {
    event.preventDefault();
    const { id, password } = Object.fromEntries(new FormData(resetForm));
    if (await save(event.submitter, { action: "resetPassword", id, password }, "已重置密码。")) resetForm.reset();
  };
  permissionForm.elements.id.onchange = fillPermissionForm;
  permissionForm.onsubmit = event => {
    event.preventDefault();
    const { id, access } = Object.fromEntries(new FormData(permissionForm));
    save(event.submitter, { action: "accountPermissions", id, permissions: accessPermissions(access) }, "已保存账号权限。");
  };

  function fillMemberRules() {
    const id = rulesForm.elements.id.value;
    const custom = memberRules.get(id);
    const values = custom || defaults;
    for (const field of pointFields) rulesForm.elements[field].value = values[field] ?? "";
    byId("member-rules-note").textContent = id ? (custom ? "当前使用专属规则。" : "当前使用默认积分规则。") : "请选择账号。";
    rulesForm.querySelector("[type=submit]").disabled = !id;
    byId("inherit-rules").disabled = !custom;
  }

  rulesForm.elements.id.onchange = fillMemberRules;
  rulesForm.onsubmit = event => {
    event.preventDefault();
    const { id } = rulesForm.elements;
    const values = Object.fromEntries(pointFields.map(field => [field, rulesForm.elements[field].valueAsNumber]));
    save(event.submitter, { action: "memberRules", id: id.value, ...values }, "已保存账号积分规则。");
  };
  byId("inherit-rules").onclick = event => {
    save(event.currentTarget, { action: "memberRules", id: rulesForm.elements.id.value, inherit: true }, "已恢复默认积分规则。");
  };

  async function loadHistory(more = false) {
    const request = ++historyRequest;
    const id = historyForm.elements.id.value;
    const list = byId("point-history");
    const cursor = more ? historyNext : null;
    if (!more) {
      list.replaceChildren();
      historyNext = null;
      historyMore.hidden = true;
    }
    historyStatus.dataset.error = "false";
    if (!id) {
      historyStatus.textContent = "请选择账号。";
      return;
    }
    historyStatus.textContent = "正在读取积分流水…";
    historyMore.disabled = true;
    try {
      const { account, entries, next } = await getHistory(id, cursor);
      if (request !== historyRequest) return;
      historyStatus.textContent = account.name + " · 余额 " + account.balance + " 分";
      if (!entries.length && !more) list.textContent = "暂无积分流水。";
      for (const event of entries) {
        const item = node("li", "", "list-heading");
        const detail = node("div");
        const state = event.kind === "redeem" ? (event.fulfilled ? "已发放" : "待发放") : "";
        detail.append(node("strong", event.label), node("p", [event.day, event.actor, state].filter(Boolean).join(" · "), "token-meta"));
        item.append(detail, node("b", (event.delta > 0 ? "+" : "") + event.delta + " 分"));
        list.append(item);
      }
      historyNext = next;
      historyMore.hidden = !next;
    } catch (error) {
      if (request !== historyRequest) return;
      historyStatus.dataset.error = "true";
      historyStatus.textContent = error.message;
    } finally {
      if (request === historyRequest) historyMore.disabled = false;
    }
  }

  historyForm.elements.id.onchange = () => loadHistory();
  historyForm.onsubmit = event => { event.preventDefault(); loadHistory(); };
  historyMore.onclick = () => loadHistory(true);

  function render(data, siteKey) {
    projects = new Map(data.projects.map(project => [project.id, project]));
    branches = new Map();
    for (const project of projects.values()) {
      if (!branches.has(project.parent_id)) branches.set(project.parent_id, []);
      branches.get(project.parent_id).push(project);
    }
    byId("project-tree").replaceChildren(projects.size ? projectList(null) : node("p", "还没有项目。", "token-meta"));
    if (editing && !projects.has(editing)) projectEditor();
    else {
      parentOptions();
      deleteProject.disabled = branches.has(editing);
      byId("project-delete-note").hidden = !editing || !deleteProject.disabled;
    }

    members = new Map(data.members.map(member => [member.id, member]));
    memberRules = new Map(data.memberRules.map(rule => [rule.member, rule]));
    defaults = data.rules;
    for (const form of [permissionForm, resetForm, rulesForm, historyForm, byId("adjust-form")]) {
      const label = member => member.name + (form.id === "adjust-form" ? " · " + member.balance + " 分" : "");
      setOptions(form.elements.id, "请选择账号", Array.from(members.values(), member => new Option(label(member), member.id)));
    }
    canSetPermissions = siteKey;
    byId("permission-panel").hidden = byId("new-account-access").hidden = !siteKey;
    accountForm.elements.access.disabled = !siteKey;
    fillPermissionForm();
    fillMemberRules();
    passwordLength();
    accountList();
  }

  function reset() {
    ++historyRequest;
    historyNext = null;
    for (const form of [accountForm, permissionForm, resetForm, rulesForm, historyForm]) form.reset();
    render({ projects: [], members: [], memberRules: [], rules: {} }, false);
    projectEditor();
    byId("point-history").replaceChildren();
    historyStatus.textContent = "请选择账号。";
    historyStatus.dataset.error = "false";
    historyMore.hidden = true;
  }

  reset();
  return { render, reset, showHistory(id) {
    historyForm.elements.id.value = id;
    return loadHistory();
  } };
}
