"use client";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
type Row = {id:string; title:string; description?:string; price?:string; category?:string; body?:string; video_url?:string; is_active?:boolean; is_published?:boolean; is_approved?:boolean; sort_order?:number; created_at?:string};
export default function Admin(){
 const [session,setSession]=useState<any>(null),[tab,setTab]=useState("services"),[rows,setRows]=useState<Row[]>([]),[message,setMessage]=useState(""),[email,setEmail]=useState(""),[password,setPassword]=useState("");
const [editingId,setEditingId]=useState<string | null>(null);
 const [draft,setDraft]=useState({
  title:"",
  description:"",
  price:"",
  category:"서든어택",
  body:"",
 image_url:"",
sort_order:"0"
});
 const [kakao,setKakao]=useState("");
 const [videoFile,setVideoFile]=useState<File | null>(null);
const [currentVideoUrl,setCurrentVideoUrl]=useState("");
 const [recovery,setRecovery]=useState(false);
 const [newPassword,setNewPassword]=useState("");
 useEffect(()=>{if(!supabase)return;supabase.auth.getSession().then(({data})=>setSession(data.session));const {data}=supabase.auth.onAuthStateChange((event,s)=>{
 setSession(s);
 if(event==="PASSWORD_RECOVERY")setRecovery(true);
});return()=>data.subscription.unsubscribe();},[]);
 async function load(t=tab){
  if(!supabase)return;

  const table=t==="services"?"services":t==="notices"?"notices":t==="events"?"events":"reviews";

  let query = supabase.from(table).select("*");

  if(t==="services"){
    query = query.order("sort_order",{ascending:true});
  }else{
    query = query.order("created_at",{ascending:false});
  }

  const {data,error}=await query;

  if(error)setMessage(error.message);
  else setRows((data||[]) as Row[]);
}
 useEffect(()=>{if(session)load(tab);},[session,tab]);
  async function sendRecovery(){
  if(!supabase)return;
  if(!email){setMessage("이메일을 먼저 입력하세요.");return;}
  const {error}=await supabase.auth.resetPasswordForEmail(email,{redirectTo:window.location.origin+"/admin"});
  setMessage(error?"이메일 발송 실패: "+error.message:"비밀번호 재설정 이메일을 보냈습니다. 메일을 확인하세요.");
 }

 async function updatePassword(){
  if(!supabase)return;
  if(newPassword.length<8){setMessage("비밀번호는 8자 이상 입력하세요.");return;}
  const {error}=await supabase.auth.updateUser({password:newPassword});
  if(error)setMessage("비밀번호 변경 실패: "+error.message);
  else{setMessage("비밀번호가 변경되었습니다.");setRecovery(false);setNewPassword("");}
 }
 async function login(e:React.FormEvent){e.preventDefault();if(!supabase)return;const {data,error}=await supabase.auth.signInWithPassword({email,password});if(error)setMessage("로그인 실패: 아이디(이메일)와 비밀번호를 확인하세요.");else{setSession(data.session);setMessage("로그인되었습니다.");}}
async function uploadServiceVideo(){
  if(!supabase || !videoFile) return null;

  const fileExt = videoFile.name.split(".").pop();
  const fileName = `${Date.now()}-${crypto.randomUUID()}.${fileExt}`;

  const {error} = await supabase.storage
    .from("service-videos")
    .upload(fileName, videoFile);

  if(error){
    setMessage("영상 업로드 실패: " + error.message);
    return null;
  }

  const {data} = supabase.storage
    .from("service-videos")
    .getPublicUrl(fileName);

  return data.publicUrl;
}
async function save(e:React.FormEvent){
  e.preventDefault();
  if(!supabase)return;

  let table=tab==="services"?"services":tab==="notices"?"notices":tab==="events"?"events":"reviews";

const videoUrl = videoFile
  ? await uploadServiceVideo()
  : currentVideoUrl;

if(videoFile && !videoUrl) return;

let payload:any=tab==="services"
    ? {
        title:draft.title,
        description:draft.description,
        price:draft.price,
        category:draft.category,
     video_url: videoUrl,
       is_active: editingId ? undefined : true,
sort_order: Number(draft.sort_order) || 0
      }
    : tab==="reviews"
      ? {
          title:draft.title,
          body:draft.body,
          is_approved:false
        }
      : tab==="notices"
        ? {
            title:draft.title,
            body:draft.body,
            category:draft.category==="서든어택"?"공지사항":draft.category,
            image_url:draft.image_url,
            is_published:true
          }
        : {
            title:draft.title,
            body:draft.body,
            is_published:true
          };

 
const {error}=editingId
  ? await supabase.from(table).update(payload).eq("id",editingId)
  : await supabase.from(table).insert(payload);

  if(error)setMessage("저장 실패: "+error.message);
  else{
    setMessage(editingId ? "수정되었습니다." : "등록되었습니다.");
    setDraft({
      title:"",
      description:"",
      price:"",
      category:"서든어택",
      body:"",
      image_url:"",
sort_order:"0"
    });
   setVideoFile(null);
setCurrentVideoUrl("");
   setEditingId(null);
    load();
  }
}

 function editService(row: Row) {
  setDraft({
    title: row.title || "",
    description: row.description || "",
    price: row.price || "",
    category: row.category || "서든어택",
    body: row.body || "",
    image_url: "",
sort_order: String(row.sort_order ?? 0)
   });

  setCurrentVideoUrl(row.video_url || "");
  setVideoFile(null);

  setEditingId(row.id);
}
 
function editNotice(row: Row) {
  setDraft({
    title: row.title || "",
    description: "",
    price: "",
    category: row.category || "공지사항",
    body: row.body || "",
    image_url: (row as any).image_url || "",
    sort_order: "0"
  });

  setEditingId(row.id);
}

 async function remove(id:string){if(!supabase||!confirm("정말 삭제할까요?"))return;const table=tab==="services"?"services":tab==="notices"?"notices":tab==="events"?"events":"reviews";const {error}=await supabase.from(table).delete().eq("id",id);setMessage(error?.message||"삭제했습니다.");load();}
 async function toggle(row:Row){if(!supabase)return;const table=tab==="services"?"services":tab==="reviews"?"reviews":tab==="events"?"events":"notices";const key=tab==="services"?"is_active":tab==="reviews"?"is_approved":"is_published";const {error}=await supabase.from(table).update({[key]:!row[key as keyof Row]}).eq("id",row.id);setMessage(error?.message||"상태를 변경했습니다.");load();}
 async function loadKakao(){if(!supabase)return;const {data}=await supabase.from("site_settings").select("value").eq("key","kakao_url").maybeSingle();setKakao(data?.value||"");}
 async function saveKakao(){if(!supabase)return;const {error}=await supabase.from("site_settings").upsert({key:"kakao_url",value:kakao});setMessage(error?.message||"카카오톡 링크를 저장했습니다.");}
 if(!supabase)return <main className="adminShell"><div className="adminBox"><h1>SA RIPPER ADMIN</h1><p>.env.local에 Supabase 설정을 먼저 입력하세요.</p><a href="/">← 홈페이지</a></div></main>;
 if(recovery)return <main className="adminShell"><form className="adminBox" onSubmit={e=>{e.preventDefault();updatePassword();}}><h1>새 비밀번호 설정</h1><label>새 비밀번호<input type="password" required minLength={8} value={newPassword} onChange={e=>setNewPassword(e.target.value)} placeholder="8자 이상 입력하세요"/></label><button className="btn">비밀번호 변경</button>{message&&<p>{message}</p>}</form></main>;

if(!session)return <main className="adminShell"><form className="adminBox" onSubmit={login}><a className="logo" href="/">SA <b>RIPPER</b></a><h1>관리자 로그인</h1><p>등록된 관리자 계정으로 로그인하세요.</p><label>아이디 (이메일)<input type="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label><label>비밀번호<input type="password" required value={password} onChange={e=>setPassword(e.target.value)}/></label><button className="btn">로그인</button><button type="button" onClick={sendRecovery}>비밀번호 재설정 이메일 받기</button>{message&&<p>{message}</p>}<a href="/">← 홈페이지로 돌아가기</a></form></main>;
return <main className="adminShell"><div className="adminLayout"><aside className="adminSide"><a className="logo" href="/">SA <b>RIPPER</b></a><p>ADMIN PANEL</p>{[["services","상품 관리 / 가격"],["points","포인트 관리"],["notices","공지사항"],["events","이벤트"],["reviews","후기 승인"],["applications","신청 / 문의"]].map(([k,v])=><button key={k} className={tab===k?"selected":""} onClick={()=>{setTab(k);setMessage("");}}>{v}</button>)}<button onClick={()=>supabase?.auth.signOut()}>로그아웃</button><a href="/">홈페이지 보기 ↗</a></aside><section className="adminMain"><div className="adminTop"><div><small>SA RIPPER MANAGEMENT</small><h1>관리자 대시보드</h1></div><span>로그인됨</span></div>{message&&<p className="adminMessage">{message}</p>}
 {tab==="points"?<Purchases/>:tab==="applications"?<Applications/>:tab==="settings"?null:<><form className="adminForm" onSubmit={save}><h2>{tab==="services"?"상품 등록":tab==="notices"?"공지 작성":tab==="events"?"이벤트 등록":"후기 등록"}</h2><label>제목<input required value={draft.title} onChange={e=>setDraft({...draft,title:e.target.value})}/></label>
{tab==="services" ? (
  <>
    <label>카테고리<input value={draft.category} onChange={e=>setDraft({...draft,category:e.target.value})}/></label>
    <label>가격 표시<input value={draft.price} onChange={e=>setDraft({...draft,price:e.target.value})} placeholder="예: 상담 후 안내"/></label>
   <label>
  정렬 순서
  <input
    type="number"
    value={draft.sort_order}
    onChange={e=>setDraft({...draft,sort_order:e.target.value})}
    placeholder="숫자가 작을수록 먼저 표시"
  />
</label>
    <label>설명<textarea value={draft.description} onChange={e=>setDraft({...draft,description:e.target.value})}/></label>
   <label>
  상품 소개 영상 (MP4)
  <input
    type="file"
    accept="video/mp4"
    onChange={e=>{
      setVideoFile(e.target.files?.[0] || null);
    }}
  />
</label>
  </>
) : tab==="notices" ? (
  <>
    <label>공지 카테고리
      <select value={draft.category==="서든어택"?"공지사항":draft.category} onChange={e=>setDraft({...draft,category:e.target.value})}>
        <option value="공지사항">공지사항</option>
        <option value="업데이트">업데이트</option>
        <option value="점검안내">점검 안내</option>
        <option value="이벤트">이벤트</option>
      </select>
    </label>
    <label>이미지 주소
      <input value={draft.image_url} onChange={e=>setDraft({...draft,image_url:e.target.value})} placeholder="이미지 URL을 입력하세요"/>
    </label>
    <label>내용<textarea value={draft.body} onChange={e=>setDraft({...draft,body:e.target.value})}/></label>
  </>
) : (
  <label>내용<textarea value={draft.body} onChange={e=>setDraft({...draft,body:e.target.value})}/></label>
)}

<button className="btn" type="submit">
  {editingId ? "수정 완료" : "등록하기"}
</button>

{editingId && (
  <button
    type="button"
    onClick={() => {
      setEditingId(null);
      setDraft({
        title: "",
        description: "",
        price: "",
        category: "서든어택",
        body: "",
        image_url: "",
        sort_order: "0"
      });
      setCurrentVideoUrl("");
      setVideoFile(null);
      setMessage("수정이 취소되었습니다.");
    }}
  >
    수정 취소
  </button>
)}
</form><h2>등록된 항목</h2><div className="adminRows">{rows.map(r=><article key={r.id}><div><b>{r.title}</b><p>{r.description||r.body||r.price}</p></div><div className="rowActions">
  
{tab === "services" ? (
  <button onClick={() => editService(r)}>
    수정
  </button>
) : (tab === "notices" || tab === "events") ? (
  <button onClick={() => editNotice(r)}>
    수정
  </button>
) : null}


  <button onClick={() => toggle(r)}>
    {tab==="services"
      ? (r.is_active ? "노출 중" : "숨김")
      : tab==="reviews"
        ? (r.is_approved ? "승인됨" : "승인 대기")
        : (r.is_published ? "게시 중" : "비공개")}
  </button>

  <button onClick={() => remove(r.id)}>
    삭제
  </button>
</div></article>)}</div></>}
 <div className="adminForm"><h2>카카오톡 상담 링크</h2><label>오픈채팅 URL<input value={kakao} onFocus={loadKakao} onChange={e=>setKakao(e.target.value)} placeholder="https://open.kakao.com/o/..."/></label><button className="btn" onClick={saveKakao}>링크 저장</button></div>
 </section></div></main>;
}

function Applications(){
  const [items,setItems]=useState<any[]>([]);
  const [msg,setMsg]=useState("문의 목록을 불러오는 중...");

  useEffect(()=>{
    (async()=>{
      if(!supabase)return;

      const {data,error}=await supabase
        .from("applications")
        .select("*")
        .order("created_at",{ascending:false});

      if(error){
        setMsg("조회 오류: "+error.message);
        return;
      }

      setItems(data||[]);
      setMsg(data?.length ? "" : "데이터가 없습니다.");
    })();
  },[]);

  return <>
    <h2>상품 문의 및 신청</h2>
    {msg&&<p>{msg}</p>}
    <div className="adminRows">
      {items.map(x=>(
        <article key={x.id}>
          <div>
            <b>{x.nickname} · {x.category}</b>
            <p>{x.details}</p>
            <small>
              {x.contact} · {x.created_at ? new Date(x.created_at).toLocaleString("ko-KR") : ""}
            </small>
          </div>
        </article>
      ))}
    </div>
  </>;
}

function Purchases(){
  const [items,setItems]=useState<any[]>([]);
  const [msg,setMsg]=useState("구매 내역을 불러오는 중...");
  const [userId,setUserId]=useState("");
  const [amount,setAmount]=useState("");
  const [description,setDescription]=useState("");
 const [deductUserId,setDeductUserId]=useState("");
const [deductAmount,setDeductAmount]=useState("");

 const [memberBalance,setMemberBalance]=useState<number | null>(null);
const [memberTotalPurchase,setMemberTotalPurchase]=useState(0);
const [memberLookupMsg,setMemberLookupMsg]=useState("");

 useEffect(()=>{
  setMemberBalance(null);
  setMemberTotalPurchase(0);
  setMemberLookupMsg("");
},[deductUserId]);

async function lookupMember(){
  if(!supabase)return;

  const id=deductUserId.trim();

  if(!id){
    setMemberLookupMsg("회원 ID를 입력해 주세요.");
    return;
  }

  const {data,error}=await supabase
    .from("point_transactions")
    .select("points")
    .eq("user_id",id);

  if(error){
    setMemberLookupMsg("조회 오류: "+error.message);
    return;
  }

  const balance=(data||[]).reduce(
    (sum,item)=>sum+Number(item.points||0),0
  );

  const {data:purchases,error:purchaseError}=await supabase
    .from("purchases")
    .select("amount")
    .eq("user_id",id)
    .eq("status","approved");

  if(purchaseError){
    setMemberLookupMsg("구매 내역 조회 오류: "+purchaseError.message);
    return;
  }

  const total=(purchases||[]).reduce(
    (sum,item)=>sum+Number(item.amount||0),0
  );

  setMemberBalance(balance);
  setMemberTotalPurchase(total);
  setMemberLookupMsg("회원 조회가 완료되었습니다.");
}

  async function loadPurchases(){
    if(!supabase)return;

    const {data,error}=await supabase
      .from("purchases")
      .select("*")
      .order("created_at",{ascending:false});

    if(error){
      setMsg("조회 오류: "+error.message);
      return;
    }

    setItems(data||[]);
    setMsg(data?.length ? "" : "구매 내역이 없습니다.");
  }

  useEffect(()=>{
    loadPurchases();
  },[]);

  async function addPurchase(e:any){
    e.preventDefault();
    if(!supabase)return;

    const purchaseAmount=Number(amount);

    if(!userId.trim() || !Number.isInteger(purchaseAmount) || purchaseAmount<=0){
      setMsg("회원 ID와 올바른 구매 금액을 입력해 주세요.");
      return;
    }

    const {error}=await supabase.from("purchases").insert({
      user_id:userId.trim(),
      amount:purchaseAmount,
      description:description.trim()||"구매 내역",
      status:"pending"
    });

    if(error){
      setMsg("등록 오류: "+error.message);
      return;
    }

    setUserId("");
    setAmount("");
    setDescription("");
    setMsg("구매 내역이 등록되었습니다.");
    loadPurchases();
  }

  async function approve(id:string){
    if(!supabase)return;

    const {data,error}=await supabase.rpc(
      "approve_purchase",
      {p_purchase_id:id}
    );

    if(error){
      setMsg("승인 오류: "+error.message);
      return;
    }

    setMsg(`${data}P 적립이 완료되었습니다.`);
    loadPurchases();
  }

 async function deductPoints(){
  if(!supabase)return;

  const points=Number(deductAmount);

  if(!deductUserId.trim() || !Number.isInteger(points) || points<=0){
    setMsg("회원 ID와 올바른 차감 포인트를 입력해 주세요.");
    return;
  }

  if(memberBalance===null){
    setMsg("먼저 회원 정보 조회를 해주세요.");
    return;
  }

  if(points>memberBalance){
    setMsg(`보유 포인트가 부족합니다. 현재 잔액은 ${memberBalance.toLocaleString("ko-KR")}P입니다.`);
    return;
  }

  const {data,error}=await supabase.rpc(
    "deduct_member_points",
    {
      p_user_id:deductUserId.trim(),
      p_points:points,
      p_reason:"카카오톡/디스코드 주문 포인트 사용"
    }
  );

  if(error){
    setMsg("포인트 차감 오류: "+error.message);
    return;
  }

  setMemberBalance(prev=>prev===null?null:prev-points);
  setMsg(`${points.toLocaleString("ko-KR")}P 차감이 완료되었습니다.`);
  setDeductAmount("");
}

  
 
  return <>
    <h2>포인트 관리</h2>

    <form className="adminForm" onSubmit={addPurchase}>
      <h3>회원 구매 내역 등록</h3>

      <label>
        회원 ID (UUID)
        <input
          required
          value={userId}
          onChange={e=>setUserId(e.target.value)}
          placeholder="회원의 Supabase 사용자 ID"
        />
      </label>

      <label>
        구매 금액 (원)
        <input
          required
          type="number"
          min="1"
          step="1"
          value={amount}
          onChange={e=>setAmount(e.target.value)}
          placeholder="예: 100000"
        />
      </label>

      <label>
        구매 내용
        <input
          value={description}
          onChange={e=>setDescription(e.target.value)}
          placeholder="예: 상품 구매"
        />
      </label>

      <button className="btn" type="submit">
        구매 내역 등록
      </button>
    </form>
   
    <form className="adminForm" onSubmit={(e)=>{
      e.preventDefault();
      deductPoints();
    }}>
      <h3>회원 포인트 차감</h3>

      <label>
        회원 ID (UUID)
        <input
          required
          value={deductUserId}
          onChange={e=>setDeductUserId(e.target.value)}
          placeholder="회원의 Supabase 사용자 ID"
        />
      </label>
     
     <button
        className="btn"
        type="button"
        onClick={lookupMember}
      >
        회원 정보 조회
      </button>

      {memberLookupMsg&&<p>{memberLookupMsg}</p>}

      {memberBalance!==null&&(
       <div className="membershipCard">
  <h3>회원 정보</h3>

  <p>
    현재 보유 포인트: {memberBalance.toLocaleString("ko-KR")} P
  </p>

  <p>
    누적 구매 금액: {memberTotalPurchase.toLocaleString("ko-KR")}원
  </p>

  <p>
    회원 등급: {
      memberTotalPurchase >= 500000 ? "플래티넘" :
      memberTotalPurchase > 250000 ? "골드" :
      memberTotalPurchase > 150000 ? "실버" :
      "브론즈"
    }
  </p>

  <p>
    포인트 적립률: {
      memberTotalPurchase >= 500000 ? "15%" :
      memberTotalPurchase > 250000 ? "10%" :
      memberTotalPurchase > 150000 ? "5%" :
      "3%"
    }
  </p>

  <p>
    매크로 이용권: {
      memberTotalPurchase >= 500000 ? "1시간권 2장" :
      memberTotalPurchase > 150000 ? "1시간권 1장" :
      "없음"
    }
  </p>
</div>
      )}

      <label>
    
      
       사용할 포인트
        <input
          required
          type="number"
          min="1"
          step="1"
          value={deductAmount}
          onChange={e=>setDeductAmount(e.target.value)}
          placeholder="예: 5000"
        />
      </label>

      <button className="btn" type="submit">
        포인트 차감하기
      </button>
    </form>


    {msg&&<p>{msg}</p>}

    <h3>구매 내역 목록</h3>

    <div className="adminRows">
      {items.map(x=>(
        <article key={x.id}>
          <div>
            <b>구매 금액: {Number(x.amount).toLocaleString("ko-KR")}원</b>
            <p>회원 ID: {x.user_id}</p>
            <p>적립 포인트: {x.points_awarded}P</p>
            <p>상태: {x.status==="pending"?"승인 대기":x.status==="approved"?"승인 완료":"취소"}</p>
            <small>{x.description||"구매 내역"} · {new Date(x.created_at).toLocaleString("ko-KR")}</small>
          </div>
          {x.status==="pending"&&(
            <button onClick={()=>approve(x.id)}>등급별 포인트 승인</button>
          )}
        </article>
      ))}
    </div>
  </>;
}
