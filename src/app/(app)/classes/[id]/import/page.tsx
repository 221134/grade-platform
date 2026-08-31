"use client"

import { useState } from "react"
import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import { ArrowLeft, FileUp } from "lucide-react"
import * as XLSX from "xlsx"
import { createClient } from "@/lib/supabase/client"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

type ColType = "ignore" | "no" | "name" | "subject"

interface ColConfig {
  idx: number
  header: string
  type: ColType
  subjectName: string
  fullScore: number
}

interface Issue {
  row: number // 数据行号（从 1 开始，不含表头）
  reason: string
}

function guessType(header: string): ColType {
  const h = header.trim()
  if (/学号|编号|序号|^no\.?$|^id$/i.test(h)) return "no"
  if (/姓名|名字|学生|^name$/i.test(h)) return "name"
  return "subject"
}

function guessSubjectName(header: string): string {
  return header.trim().replace(/(分数|成绩|分)$/, "") || header.trim()
}

// 新高考常见科目满分默认值（语数外 150，选考/其余 100，文理综 300）
function guessFullScore(subjectName: string): number {
  const s = subjectName.trim()
  if (/(语文|数学|英语|外语|日语|俄语|法语|德语|西班牙语)/.test(s)) return 150
  if (/(文综|理综|综合)/.test(s)) return 300
  return 100
}

export default function ImportPage() {
  const { id: classId } = useParams<{ id: string }>()
  const router = useRouter()

  const [step, setStep] = useState(1)
  const [examTitle, setExamTitle] = useState("")
  const [examDate, setExamDate] = useState("")
  const [rows, setRows] = useState<(string | number | null)[][]>([])
  const [cols, setCols] = useState<ColConfig[]>([])
  const [fileName, setFileName] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [importing, setImporting] = useState(false)
  const [issues, setIssues] = useState<Issue[]>([])

  const dataRows = rows.slice(1) // 去掉表头

  async function handleFile(file: File) {
    setError(null)
    try {
      const buf = await file.arrayBuffer()
      const wb = XLSX.read(buf)
      const ws = wb.Sheets[wb.SheetNames[0]]
      const raw = XLSX.utils.sheet_to_json(ws, {
        header: 1,
        defval: null,
      }) as (string | number | null)[][]
      const nonEmpty = raw.filter((r) => r.some((c) => c !== null && String(c).trim() !== ""))
      if (nonEmpty.length < 2) {
        setError("文件内容为空或只有表头，请检查文件")
        return
      }
      const headerRow = nonEmpty[0].map((c) => String(c ?? "").trim())
      setRows(nonEmpty)
      setCols(
        headerRow.map((h, i) => ({
          idx: i,
          header: h,
          type: guessType(h),
          subjectName: guessSubjectName(h),
          fullScore: guessFullScore(guessSubjectName(h)),
        }))
      )
      setFileName(file.name)
      if (!examTitle) setExamTitle(file.name.replace(/\.(xlsx|xls|csv)$/i, ""))
      setStep(2)
    } catch {
      setError("文件解析失败，请确认是 .xlsx / .xls / .csv 格式")
    }
  }

  function updateCol(idx: number, patch: Partial<ColConfig>) {
    setCols((prev) => prev.map((c) => (c.idx === idx ? { ...c, ...patch } : c)))
  }

  // 校验：非数字、超满分、缺学号、重复科目
  function validate(): Issue[] {
    const result: Issue[] = []
    const noCol = cols.find((c) => c.type === "no")
    const subCols = cols.filter((c) => c.type === "subject")

    const subjectNames = subCols.map((c) => c.subjectName)
    const dup = subjectNames.filter((n, i) => subjectNames.indexOf(n) !== i)
    if (dup.length > 0) {
      result.push({ row: 0, reason: `科目名重复：${[...new Set(dup)].join("、")}` })
    }

    dataRows.forEach((r, i) => {
      const rowNo = i + 2 // 表头是第 1 行
      if (noCol) {
        const no = String(r[noCol.idx] ?? "").trim()
        if (!no) {
          result.push({ row: rowNo, reason: "缺少学号" })
          return
        }
      }
      for (const c of subCols) {
        const cell = r[c.idx]
        if (cell === null || String(cell).trim() === "") continue // 空视为缺考
        const v = Number(cell)
        if (isNaN(v) || !isFinite(v)) {
          result.push({ row: rowNo, reason: `「${c.subjectName}」不是有效数字：${cell}` })
        } else if (v < 0 || v > c.fullScore) {
          result.push({
            row: rowNo,
            reason: `「${c.subjectName}」超出满分范围（0-${c.fullScore}）：${v}`,
          })
        }
      }
    })
    return result
  }

  function goToStep3() {
    setError(null)
    const noCol = cols.find((c) => c.type === "no")
    if (!noCol) {
      setError("请至少指定一列作为「学号」")
      return
    }
    if (!examTitle.trim()) {
      setError("请填写考试名称")
      return
    }
    setIssues(validate())
    setStep(3)
  }

  async function doImport() {
    setImporting(true)
    setError(null)
    const supabase = createClient()
    const noCol = cols.find((c) => c.type === "no")!
    const nameCol = cols.find((c) => c.type === "name")
    const subCols = cols.filter((c) => c.type === "subject")

    // 有问题的行整体跳过
    const badRows = new Set(issues.filter((i) => i.row > 0).map((i) => i.row))
    const validRows = dataRows.filter((_, i) => !badRows.has(i + 2))

    try {
      // 1. 创建考试
      const { data: examData, error: examErr } = await supabase
        .from("exams")
        .insert({
          class_id: classId,
          title: examTitle.trim(),
          exam_date: examDate || null,
        })
        .select("id")
        .single()
      if (examErr) throw examErr

      // 2. 学生档案 upsert（按 班级+学号 唯一）
      const noToName = new Map<string, string>()
      for (const r of validRows) {
        const no = String(r[noCol.idx] ?? "").trim()
        if (!no) continue
        const name = nameCol ? String(r[nameCol.idx] ?? "").trim() : ""
        if (!noToName.has(no)) noToName.set(no, name)
      }
      const { data: upserted, error: stuErr } = await supabase
        .from("students")
        .upsert(
          [...noToName.entries()].map(([no, name]) => ({
            class_id: classId,
            student_no: no,
            name,
          })),
          { onConflict: "class_id,student_no" }
        )
        .select("id, student_no")
      if (stuErr) throw stuErr
      const noToId = new Map(
        (upserted ?? []).map((s) => [
          String((s as { student_no: string }).student_no),
          (s as { id: string }).id,
        ])
      )

      // 3. 成绩批量写入（长表）
      const scoreRows = validRows.flatMap((r) => {
        const no = String(r[noCol.idx] ?? "").trim()
        const studentId = noToId.get(no)
        if (!studentId) return []
        return subCols.flatMap((c) => {
          const cell = r[c.idx]
          if (cell === null || String(cell).trim() === "") return []
          return [
            {
              exam_id: (examData as { id: string }).id,
              student_id: studentId,
              subject: c.subjectName,
              score: Number(cell),
              full_score: c.fullScore,
            },
          ]
        })
      })
      if (scoreRows.length > 0) {
        const { error: scoreErr } = await supabase.from("scores").insert(scoreRows)
        if (scoreErr) throw scoreErr
      }

      router.push(`/classes/${classId}/exams/${(examData as { id: string }).id}`)
      router.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : "导入失败，请重试")
      setImporting(false)
    }
  }

  const preview = dataRows.slice(0, 5)

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="space-y-1">
        <Link
          href={`/classes/${classId}`}
          className="inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" />
          返回班级
        </Link>
        <h1 className="text-2xl font-semibold">导入成绩</h1>
        <p className="text-sm text-muted-foreground">
          {step === 1 && "第一步：选择成绩文件"}
          {step === 2 && "第二步：确认列映射"}
          {step === 3 && "第三步：确认并导入"}
        </p>
      </div>

      {step === 1 && (
        <Card>
          <CardHeader>
            <CardTitle>上传成绩文件</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="exam-title">考试名称</Label>
                <Input
                  id="exam-title"
                  placeholder="如：10月月考"
                  value={examTitle}
                  onChange={(e) => setExamTitle(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="exam-date">考试日期</Label>
                <Input
                  id="exam-date"
                  type="date"
                  value={examDate}
                  onChange={(e) => setExamDate(e.target.value)}
                />
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between">
                <Label>成绩文件（.xlsx / .xls / .csv）</Label>
                <div className="flex gap-3 text-sm">
                  <a
                    href="/templates/成绩导入模板.xlsx"
                    download
                    className="text-primary hover:underline"
                  >
                    下载 xlsx 模板
                  </a>
                  <a
                    href="/templates/成绩导入模板.csv"
                    download
                    className="text-primary hover:underline"
                  >
                    下载 csv 模板
                  </a>
                </div>
              </div>
              <label className="mt-2 flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed p-10 text-center transition-colors hover:bg-muted/50">
                <FileUp className="size-8 text-muted-foreground" />
                <span className="text-sm font-medium">
                  点击选择文件{fileName ? `：${fileName}` : ""}
                </span>
                <span className="text-xs text-muted-foreground">
                  第一行是表头（学号、姓名、各科分数），系统会自动识别
                </span>
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    if (f) handleFile(f)
                  }}
                />
              </label>
            </div>
            {error && (
              <p className="text-sm text-red-600" role="alert">
                {error}
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {step === 2 && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>列映射</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {cols.map((c) => (
                  <div
                    key={c.idx}
                    className="flex flex-wrap items-center gap-3 rounded-lg border p-3"
                  >
                    <div className="w-32 shrink-0 font-medium text-sm truncate" title={c.header}>
                      {c.header || `第${c.idx + 1}列`}
                    </div>
                    <Select
                      value={c.type}
                      onValueChange={(v) => updateCol(c.idx, { type: v as ColType })}
                    >
                      <SelectTrigger className="w-36">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ignore">忽略</SelectItem>
                        <SelectItem value="no">学号</SelectItem>
                        <SelectItem value="name">姓名</SelectItem>
                        <SelectItem value="subject">科目</SelectItem>
                      </SelectContent>
                    </Select>
                    {c.type === "subject" && (
                      <>
                        <Input
                          className="w-36"
                          value={c.subjectName}
                          placeholder="科目名"
                          onChange={(e) => {
                            const newName = e.target.value
                            // 满分还停留在旧科目默认值时，跟随新科目名联动；手动改过则不覆盖
                            const followDefault =
                              c.fullScore === guessFullScore(c.subjectName)
                            updateCol(
                              c.idx,
                              followDefault
                                ? {
                                    subjectName: newName,
                                    fullScore: guessFullScore(newName),
                                  }
                                : { subjectName: newName }
                            )
                          }}
                        />
                        <Input
                          className="w-24"
                          type="number"
                          value={c.fullScore}
                          placeholder="满分"
                          onChange={(e) =>
                            updateCol(c.idx, { fullScore: Number(e.target.value) || 100 })
                          }
                        />
                        <span className="text-xs text-muted-foreground">满分</span>
                      </>
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>数据预览（前 5 行）</CardTitle>
              <CardDescription>
                空白单元格按缺考处理，不计入统计与排名
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    {cols.map((c) => (
                      <TableHead key={c.idx}>
                        {c.type === "ignore" ? (
                          <span className="text-muted-foreground line-through">
                            {c.header}
                          </span>
                        ) : c.type === "no" ? (
                          "学号"
                        ) : c.type === "name" ? (
                          "姓名"
                        ) : (
                          c.subjectName
                        )}
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {preview.map((r, i) => (
                    <TableRow key={i}>
                      {cols.map((c) => (
                        <TableCell key={c.idx}>
                          {r[c.idx] === null || String(r[c.idx]).trim() === ""
                            ? "—"
                            : String(r[c.idx])}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {error && (
            <p className="text-sm text-red-600" role="alert">
              {error}
            </p>
          )}
          <div className="flex justify-between">
            <Button variant="outline" onClick={() => setStep(1)}>
              上一步
            </Button>
            <Button onClick={goToStep3}>下一步：校验</Button>
          </div>
        </div>
      )}

      {step === 3 && (
        <Card>
          <CardHeader>
            <CardTitle>校验结果</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {issues.length === 0 ? (
              <p className="text-sm text-emerald-600">
                全部 {validRows().length} 行数据校验通过，可以导入。
              </p>
            ) : (
              <>
                <p className="text-sm text-amber-600">
                  发现 {issues.length} 个问题，有问题的行将被跳过：
                </p>
                <div className="max-h-60 overflow-auto rounded-lg border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-24">行号</TableHead>
                        <TableHead>问题</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {issues.map((i, idx) => (
                        <TableRow key={idx}>
                          <TableCell>
                            {i.row === 0 ? "—" : i.row}
                          </TableCell>
                          <TableCell>{i.reason}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
                <p className="text-sm text-muted-foreground">
                  将导入 {validRows().length} 行有效数据
                </p>
              </>
            )}
            <p className="text-sm text-muted-foreground">
              空白单元格按缺考处理：不写入成绩，不计入统计与排名。
            </p>
            {error && (
              <p className="text-sm text-red-600" role="alert">
                {error}
              </p>
            )}
            <div className="flex justify-between">
              <Button variant="outline" onClick={() => setStep(2)}>
                上一步
              </Button>
              <Button onClick={doImport} disabled={importing}>
                {importing ? "导入中…" : "确认导入"}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )

  function validRows() {
    const bad = new Set(issues.filter((i) => i.row > 0).map((i) => i.row))
    return dataRows.filter((_, i) => !bad.has(i + 2))
  }
}
