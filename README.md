# womencore 홈페이지 파일

- index.html — 한글 메인 (복직근이개 설명, 1분 자가진단, 프로그램, 후기, 코치, FAQ)
- en/index.html — 영문 페이지
- husband/index.html — 남편용 페이지
- assets/ — 스타일, 스크립트, 사진 (수업 사진 속 참가자 얼굴은 모자이크 처리)

## 오픈 전에 채울 것 (assets/site.js 맨 위)
1. kakao: 카카오톡 채널 주소 (입력 완료)
2. leadForm: 자가진단 연락처를 받을 구글폼
   - 구글폼에 단답형 4개(이름, 연락처, 출산 시기, 결과)를 만들기
   - 폼 미리보기 → 페이지 소스에서 entry.숫자 4개와 주소를 찾아 넣기
   - action은 .../formResponse 로 끝나는 주소

## 검색 노출
1. 도메인 연결 후 index.html·en/index.html의 canonical·hreflang 주석, sitemap.xml의 DOMAIN, robots.txt의 Sitemap 줄을 실제 주소로 바꾸기
2. 네이버 서치어드바이저·구글 서치콘솔에 사이트 등록 → 받은 확인 코드를 index.html의 meta 주석 자리에 넣기 → sitemap.xml 제출
3. 네이버는 블로그·카페 결과가 위쪽을 차지해요. 네이버 블로그 글에서 홈페이지로 링크를 꾸준히 걸어 주세요.

## SNS 최근 소식 (홈페이지 하단, 날짜 자동 표시)
GitHub Actions가 매일 아침 인스타그램·유튜브(·네이버 블로그) 최신 게시물을 가져와 assets/feed.json에 저장하고, 홈페이지가 날짜와 함께 보여 줘요. 게시물이 없으면 이 칸은 숨겨지고 채널 링크만 보여요.

1. 유튜브: 채널 ID가 이미 들어 있어요. 따로 할 일 없음.
2. 인스타그램: behold.so 무료 가입 → 인스타 계정 연결 → Add feed → JSON 선택 → 나오는 주소(https://feeds.behold.so/...)를
   .github/workflows/update-feed.yml 의 BEHOLD_URL: "" 따옴표 안에 붙여 넣기 (무료: 최근 6개, 하루 1번 갱신)
3. 네이버 블로그를 쓰면 같은 파일 NAVER_BLOG_ID에 블로그 아이디 넣기
4. GitHub 저장소 Actions 탭 → 'SNS 피드 업데이트' → Run workflow 로 바로 한 번 실행
※ .github 폴더가 업로드되지 않았다면: Add file → Create new file → 이름에 .github/workflows/update-feed.yml 입력 후 내용 붙여 넣기

## 영어 전자책 판매 (en/ebooks, 버셀에서만 작동)
- 가격: lib/products.js에서 바꾸고, en/ebooks/index.html의 표시 가격과 검색용 정보(ld+json)도 맞추기 (npm test가 확인)
- 버셀 환경변수: PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET (버셀 설정 화면에 직접 입력, 저장소에 올리지 않기)
- 실제 판매용 키: PAYPAL_LIVE_CLIENT_ID, PAYPAL_LIVE_CLIENT_SECRET (Production에만)
- 환불 확인: 비공개 Blob의 downloads/주문번호/ 폴더가 있으면 이미 내려받은 주문
- 판매 중 (2026-12-20~). 멈추려면 버셀에서 PAYPAL_ENV를 지우고 다시 배포. 시작 조건: PAYPAL_ENV=live + 비공개 Blob에 PDF 3개 올리기 + en/ebooks/index.html의 noindex 해제
- 전자책 PDF는 이 저장소(공개)에 절대 올리지 않기
- 점검: npm test

## English 7-Day Core Reset course
- Sales: `/en/courses/7-day-core-reset/`; classroom: `/en/classroom/7-day-core-reset/`.
- 19 lessons; Korean audio, English caption selection. Practice and lesson progress is local to the learner's device.
- Course checkout uses a separate SKU and server endpoint. It must never issue e-book download links.
- Set `COURSE_CORE_RESET_PRICE=69.00` and `COURSE_CORE_RESET_ACCESS_DAYS=365` in the production Vercel environment. The sandbox defaults are USD 69 and 365 days.
- Set `COURSE_CORE_RESET_VIDEO_IDS` as a **server-only, sensitive** environment variable in production, using 19 comma-separated YouTube IDs in curriculum order. Do not commit video IDs or log them.
- Keep live course payment disabled until the merchant tests payment and access recovery, confirms lesson mapping/captions, and approves launch. Setting PayPal live for the e-book shop alone leaves this course checkout in sandbox mode. Course launch also requires `COURSE_CORE_RESET_LIVE_ENABLE=true`, the two approved terms, valid video list, and valid live PayPal credentials. Sandbox payments never unlock real video IDs.
- The learner receives a time-limited classroom token after payment; a new token can be recovered with the PayPal order number and payment email while the order is completed and within the access period. The current implementation relies on continued PayPal order lookup; before a live customer launch, verify real-order retrieval and consider durable account/entitlement storage for long-term support. YouTube unlisted videos are not DRM-protected once their URLs are known.
- Run `npm test` for mocked checkout, token separation, entitlement checks and expired/refunded access.

## English Core Reset Block
- Sales: `/en/courses/core-reset-block/`; classroom: `/en/classroom/core-reset-block/`.
- Two orientation videos, an OT equipment/self-check guide, and eight weekly videos (explanation + workout for each week).
- Approved purchase terms: USD 119; 365 days. `COURSE_BLOCK_PRICE=119.00`, `COURSE_BLOCK_ACCESS_DAYS=365`.
- `COURSE_BLOCK_VIDEO_IDS` is a sensitive production-only environment variable with ten IDs in the verified curriculum order. Never commit IDs to this public repo.
- English captions confirmed by the owner and launch approved 2026-12-27. Never set `COURSE_BLOCK_CAPTIONS_READY=true` or `COURSE_BLOCK_LIVE_ENABLE=true` without verifying the captions, video mapping, and checkout. Both flags and PayPal live mode are required for real Block sales; until then it remains sandbox and does not return video IDs.
- Course refunds/expiry, SKU and token-purpose checks are tested independently of the 7-Day Core Reset and e-book checkout. The OT guide has no public health-data posting requirement.

## 전자책 후기
- 쓰는 곳: en/ebooks/review/ (구매자는 주문번호 + 페이팔 이메일, 무료 독자는 무료 전자책 링크의 코드). 관리: en/ebooks/review-admin/
- 무료 전자책 링크: 관리 화면에서 만듦 → en/ebooks/free/?code=… (14일 동안 다운로드, 처음 받은 시각은 Blob의 gifts/ 폴더)
- 누구에게 보냈는지는 비공개 Blob의 gift-list/ 에만 저장(이름을 저장소 코드에 넣지 말 것). 관리 화면에서 다운로드·후기 여부를 볼 수 있음
- 후기는 비공개 Blob의 reviews/ 폴더에 저장. 승인한 후기만 /api/reviews 로 공개. 이메일은 저장하지 않음
- 관리 열쇠는 버셀 환경변수 REVIEW_ADMIN_KEY (32자 이상). 열쇠를 바꾸면 아직 안 쓴 무료 코드도 무효가 됨. 이 저장소에 열쇠를 적지 말 것
