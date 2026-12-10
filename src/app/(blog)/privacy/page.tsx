import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo/page-metadata";

export function generateMetadata(): Promise<Metadata> {
  return pageMetadata("/privacy", {
    title: "개인정보처리방침",
    description:
      "kilian.sh가 구글 로그인으로 받는 정보와 쓰는 곳, 보관과 삭제 방법",
  });
}

const CONTACT_EMAIL = "audrb96@gmail.com";
const EFFECTIVE_DATE = "2026년 12월 10일";

/** Static policy text. Update EFFECTIVE_DATE whenever what is collected or where it goes changes. */
export default function PrivacyPage() {
  return (
    <article>
      <h1 className="mb-4 text-[28px] leading-[1.4] font-bold sm:text-[34px]">
        개인정보처리방침
      </h1>
      <p className="text-ink-3 mb-14 text-[15px]">시행일: {EFFECTIVE_DATE}</p>

      <div className="post-body">
        <p>
          kilian.sh(이하 &quot;블로그&quot;)는 개인이 운영하는 기술
          블로그입니다. 글을 읽기만 할 때는 누구인지 알 수 있는 정보를 받지
          않고, 아래의 익명 방문 통계만 남깁니다. 구글 계정으로 로그인할 때만
          아래 정보를 받습니다.
        </p>

        <h2>수집하는 정보</h2>
        <ul>
          <li>
            구글 로그인 때 구글이 알려 주는 이메일 주소, 이름, 프로필 사진 주소,
            구글 계정 식별자
          </li>
          <li>로그인을 유지하기 위한 인증 정보(쿠키)</li>
          <li>댓글을 쓰는 경우, 댓글 내용과 작성 시각</li>
          <li>
            익명 방문 통계: 본 페이지 주소, 이전 페이지 주소, 국가, 브라우저와
            기기 종류. 쿠키를 쓰지 않고, 같은 방문자인지는 하루가 지나면 구분할
            수 없는 값으로만 셉니다.
          </li>
        </ul>
        <p>비밀번호나 연락처, 결제 정보는 받지 않습니다.</p>

        <h2>이용 목적</h2>
        <ul>
          <li>로그인한 사람이 누구인지 확인합니다.</li>
          <li>댓글 옆에 작성자의 이름과 프로필 사진을 보여 줍니다.</li>
          <li>블로그 관리자인지 구분합니다.</li>
          <li>어떤 글이 읽히는지 보고 블로그를 개선합니다.</li>
        </ul>
        <p>
          광고나 마케팅에 쓰지 않고, 다른 사람이나 회사에 팔거나 넘기지
          않습니다.
        </p>

        <h2>보관 위치와 처리 위탁</h2>
        <p>블로그를 운영하기 위해 아래 서비스를 씁니다.</p>
        <ul>
          <li>Supabase: 로그인 처리와 데이터베이스(계정 정보, 댓글 저장)</li>
          <li>Vercel: 사이트 호스팅과 익명 방문 통계(Web Analytics)</li>
          <li>Google: 구글 계정 로그인</li>
          <li>
            Resend: 새 댓글이 달렸을 때 운영자에게 보내는 알림 메일(댓글 내용과
            작성자 이름)
          </li>
        </ul>

        <h2>보관 기간과 삭제</h2>
        <p>
          삭제를 요청하기 전까지 보관합니다. 아래 이메일로 요청하면 계정 정보와
          작성한 댓글을 지체 없이 지웁니다. 받은 정보를 보거나 고치고 싶을 때도
          같은 방법으로 요청하면 됩니다.
        </p>
        <p>
          구글 계정 설정의{" "}
          <a href="https://myaccount.google.com/connections">서드 파티 연결</a>
          에서 블로그와의 연결을 직접 끊을 수도 있습니다.
        </p>

        <h2>쿠키와 브라우저 저장소</h2>
        <p>
          로그인을 유지하기 위한 쿠키만 씁니다. 화면 테마(밝게·어둡게) 설정은
          브라우저에만 저장됩니다. 방문 통계도 쿠키 없이 세고, 광고용 쿠키는
          쓰지 않습니다.
        </p>

        <h2>문의</h2>
        <p>
          개인정보에 관한 문의와 삭제 요청은{" "}
          <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>로 보내 주세요.
        </p>

        <h2>방침의 변경</h2>
        <p>이 방침이 바뀌면 이 페이지에 새 시행일과 함께 알립니다.</p>
      </div>
    </article>
  );
}
