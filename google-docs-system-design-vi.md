# Google Docs - Thiết kế Hệ thống

**Tác giả:** Yangshun Tay - Ex-Meta Staff Engineer  
**Độ khó:** Hard  
**Số người hoàn thành:** 262

## Câu hỏi

Thiết kế một trình soạn thảo tài liệu cộng tác cho phép người dùng cộng tác trên một tài liệu theo thời gian thực.

**Lưu ý:** Bài viết này tập trung vào các khía cạnh cộng tác của phần mềm chỉnh sửa văn bản cộng tác và không đi sâu vào bản thân việc chỉnh sửa văn bản. Để tìm hiểu sâu về trình soạn thảo văn bản phong phú, hãy xem bài viết thiết kế hệ thống Rich Text Editor.

## Ví dụ thực tế

- Google Docs
- Notion
- Quip
- Etherpad

## Khám phá yêu cầu

### Chức năng

- Bất kỳ người tham gia nào cũng có thể chỉnh sửa/xem tài liệu
- Các cập nhật từ các đồng nghiệp trên cùng một tài liệu được phản ánh tự động
- Xung đột được giải quyết nếu những người tham gia đang chỉnh sửa cùng một phần
- Tất cả người tham gia sẽ thấy cùng một phiên bản tài liệu cuối cùng
- Sử dụng ngoại tuyến? Không bắt buộc, nhưng chúng ta sẽ thảo luận nếu có thời gian

### Phi chức năng

- Các cập nhật từ người khác được phản ánh theo thời gian thực
- Hỗ trợ tối đa 100 người chỉnh sửa đồng thời (Google cũng có giới hạn tương tự)

## Bối cảnh

Trước tiên, hãy hiểu về một phiên chỉnh sửa cộng tác trên Google Docs. Các đặc điểm sau đây được quan sát/yêu cầu đối với các phiên chỉnh sửa cộng tác:

- **Phản hồi nhanh** (theo nghĩa độ trễ): Các hành động do người tham gia thực hiện (ví dụ: chèn/xóa ký tự, định dạng) nên được phản ánh ngay lập tức.
- **Cập nhật thời gian thực**: Các hành động do đồng nghiệp thực hiện nên được phản ánh gần như ngay lập tức.
- **Dễ xung đột**: Trong một phiên, có khả năng cao xảy ra xung đột truy cập khi người tham gia làm việc và sửa đổi các phần giống nhau của tài liệu, ví dụ: xóa một câu khi người tham gia khác đang sửa đổi nó.
- **Phân tán**: Người tham gia đang truy cập ứng dụng web trên máy tính riêng của họ, không có ràng buộc địa lý.
- **Tự phát**: Người tham gia tự do đến và đi trong phiên; họ có thể rời bất cứ lúc nào hoặc tham gia bất cứ lúc nào.
- **Không thể đoán trước**: Nhìn chung, người tham gia không theo một kịch bản đã lên kế hoạch trước, không thể dự đoán thông tin nào sẽ được truy cập và theo thứ tự nào.

Thuật ngữ kỹ thuật cho phần mềm cộng tác như vậy là "hệ thống groupware". Hầu hết các sản phẩm trong Google Workspace (trước đây được gọi là G Suite) như Google Sheets và Google Slides cũng hỗ trợ cộng tác thời gian thực.

Lưu ý rằng người tham gia nên được xem xét ở cấp độ tab trình duyệt. Người dùng có thể mở cùng một tài liệu trên hai tab riêng biệt. Giả sử không có giao tiếp trực tiếp giữa các tab trình duyệt cho cùng một người dùng, sẽ đơn giản hơn khi coi mỗi tab là một người tham gia riêng biệt và đồng bộ trạng thái tài liệu của chúng.

Độ phức tạp của các giải pháp chỉnh sửa cộng tác thời gian thực chủ yếu xuất phát từ độ trễ mạng. Lý tưởng mà nói, nếu giao tiếp là tức thời, việc phát triển một trình soạn thảo cộng tác thời gian thực sẽ đơn giản như tạo một trình soạn thảo một người dùng vì các cập nhật từ đồng nghiệp sẽ xuất hiện như thể chúng được thực hiện bởi người dùng đang hoạt động.

Tuy nhiên, độ trễ mạng giới hạn tốc độ giao tiếp, dẫn đến một thách thức cơ bản: người dùng mong đợi các chỉnh sửa của chính họ được đưa vào tài liệu ngay lập tức. Tuy nhiên, nếu các chỉnh sửa này được áp dụng ngay lập tức, chúng nhất thiết phải được chèn vào các phiên bản khác nhau của tài liệu do sự chậm trễ trong giao tiếp.

Xem xét ví dụ sau: Alice và Bob bắt đầu với một tài liệu chứa từ "Mary". Bob xóa chữ cái "M" rồi chèn "H", muốn đổi từ thành "Hary". Trong khi đó, Alice, chưa nhận được chỉnh sửa của Bob, xóa chữ cái "r" rồi xóa "a", muốn đổi từ thành "My". Kết quả là cả Alice và Bob sẽ nhận được các chỉnh sửa được áp dụng cho các phiên bản tài liệu chưa từng tồn tại trên máy của họ và nếu không có xử lý đặc biệt, trạng thái tài liệu có thể phân kỳ.

Do đó, thách thức của chỉnh sửa cộng tác thời gian thực là xác định cách áp dụng chính xác các chỉnh sửa từ người dùng từ xa được tạo ban đầu trong các phiên bản tài liệu chưa từng tồn tại cục bộ và có thể xung đột với các thay đổi cục bộ của người dùng.

Thông thường, đối với thiết kế hệ thống front-end, chúng ta chỉ cần quan tâm đến những gì diễn ra trong client. Tuy nhiên, đối với chỉnh sửa cộng tác, server cũng đóng vai trò quan trọng trong giao thức cộng tác, khiến việc thảo luận về trạng thái và trách nhiệm của server trở nên cần thiết.

## Phương pháp tiếp cận

Thật khó để thiết kế toàn bộ một hệ thống phức tạp bằng cách xem xét các phần một cách riêng lẻ, nhưng cũng không có lợi cho việc học nếu kiến trúc cuối cùng được trình bày cho bạn mà không giải thích cách chúng ta đi đến những quyết định đó.

Do đó, chúng ta sẽ thảo luận về các khía cạnh khác nhau của hệ thống, các phương pháp tiếp cận khác nhau có thể được áp dụng, các đánh đổi liên quan, sau đó đưa ra quyết định về phương pháp tiếp cận tổng thể.

Điều quan trọng cần lưu ý là một số quyết định trong số này mà chúng ta sẽ đưa ra có sự phụ thuộc lẫn nhau và các quyết định chỉ có ý nghĩa khi được sử dụng cùng nhau như một phần của phương pháp tiếp cận tổng thể. Vì vậy, nếu trong khi đọc bạn thắc mắc làm thế nào chúng ta biết rằng một quyết định nào đó tốt hơn, hãy đọc tiếp trước và hy vọng các phần sau sẽ giải thích cho các quyết định trước đó.

Sau khi quyết định phương pháp tiếp cận tổng thể, chúng ta sẽ đi sâu hơn vào kiến trúc, mô hình dữ liệu và API để tiến hành.

## Hiển thị và chỉnh sửa văn bản phong phú

Trong các hệ thống được kiến trúc tốt, việc hiển thị UI của tài liệu phần lớn độc lập với các mô hình và giao thức giao tiếp đằng sau hậu trường. Chúng tôi giải thích "front-end" của trình soạn thảo cộng tác chi tiết hơn trong bài viết thiết kế hệ thống Rich Text Editor.

Dưới đây là tóm tắt các cách để xây dựng chỉnh sửa văn bản phong phú trên web:

- **DOM với con trỏ giả được bổ sung**: Sử dụng DOM thông thường chứa văn bản được định dạng bằng các phần tử và kiểu HTML được bổ sung với con trỏ giả. Phương pháp này phức tạp do cần tính toán chiều cao và vị trí con trỏ.
- **Thuộc tính contenteditable**: Bằng cách thêm thuộc tính contenteditable vào một phần tử DOM, nội dung của nó trở nên có thể chỉnh sửa và thậm chí hỗ trợ phím tắt cho định dạng in đậm, in nghiêng, gạch chân. Tuy nhiên, nó hoạt động khác nhau trong các trình duyệt khác nhau và các tùy chọn định dạng bị hạn chế.
- **Phần tử HTML <canvas>**: Đây là phương pháp nâng cao sử dụng phần tử <canvas> và hiển thị mọi thứ trong phần tử canvas – văn bản, bố cục, con trỏ, v.v. Phương pháp này về cơ bản bỏ qua nhiều thứ mà trình duyệt cung cấp và yêu cầu triển khai lại mọi thứ trong ngữ cảnh canvas.

Trong thực tế, hầu hết các trình soạn thảo văn bản phong phú trên web được xây dựng bằng thuộc tính contenteditable được hỗ trợ bởi các trình xử lý sự kiện tùy chỉnh và cho phép nhiều phần tử nội dung hơn.

Vào năm 2021, Google đã thông báo rằng Google Docs sẽ chuyển sang phương pháp hiển thị dựa trên canvas để "cải thiện hiệu suất và tính nhất quán trong cách nội dung xuất hiện trên các nền tảng khác nhau". Mặc dù Google Docs sử dụng phương pháp dựa trên canvas, nhưng nó quá phức tạp để thảo luận và hầu hết các nhà phát triển front-end không có nhiều kinh nghiệm với canvas. Chúng tôi khuyên bạn nên làm quen với phương pháp thuộc tính contenteditable trước.

Tóm lại, hầu hết các trình soạn thảo văn bản phong phú trên web sử dụng contenteditable và thực hiện phương pháp cấp cao sau:

1. Thiết kế mô hình nội dung tài liệu cụ thể cho trình soạn thảo, thường dựa trên cây
2. Tạo ánh xạ giữa mô hình và các phần tử DOM
3. Định nghĩa một tập hợp các thao tác được hỗ trợ trên mô hình này (ví dụ: chèn văn bản tại vị trí, xóa văn bản, định dạng văn bản)
4. Dịch các sự kiện người dùng (nhấn phím và nhấp chuột) thành một chuỗi các thao tác được hỗ trợ này
5. Cập nhật DOM dựa trên các thao tác này, lý tưởng là với số lần thao tác DOM tối thiểu

Đọc thêm về "front-end" của trình soạn thảo cộng tác trong bài viết thiết kế hệ thống Rich Text Editor.

## Nội dung payload yêu cầu

Khi một người tham gia thực hiện cập nhật hoặc nhận cập nhật từ người khác, payload yêu cầu nên chứa gì?

Hai phương pháp phổ biến:

- **Payload chứa toàn bộ tài liệu hiện tại**: Gửi và nhận toàn bộ trạng thái tài liệu hiện tại.
- **Payload chỉ chứa các thay đổi (delta)**: Chỉ gửi và nhận các cập nhật đã thực hiện.

### Truyền toàn bộ tài liệu

Truyền toàn bộ tài liệu cho mỗi cập nhật có các thuộc tính sau:

- **Trạng thái tài liệu rõ ràng**: Người nhận biết trạng thái đầy đủ của tài liệu mà người gửi đang xem khi cập nhật.
- **Ý định của người gửi không rõ ràng**: Chỉ bằng cách nhận tài liệu đã cập nhật, người nhận không biết những thay đổi đã được thực hiện trừ khi họ so sánh với phiên bản tài liệu của chính họ hoặc phiên bản tài liệu trước đó của người gửi, cả hai đều khó tính toán.
- **Không có khả năng mở rộng**: Khi tài liệu phát triển, lượng dữ liệu cần truyền sẽ tăng tỷ lệ thuận. Đối với tài liệu lớn, mỗi yêu cầu sẽ mất nhiều thời gian hơn để truyền.

### Chỉ truyền các thay đổi

Chỉ truyền các thay đổi có các thuộc tính sau:

- **Kích thước payload yêu cầu nhỏ**: Vì chỉ các thay đổi được gửi, kích thước payload yêu cầu thường nhỏ, thường chỉ chứa lệnh (ví dụ: chèn, xóa, định dạng) và siêu dữ liệu liên quan (ví dụ: ký tự và vị trí để chèn/xóa).
- **Kích thước payload yêu cầu hiệu quả**: Độ dài của tài liệu không ảnh hưởng đến kích thước payload yêu cầu vì các thay đổi không phụ thuộc vào trạng thái tài liệu hiện tại.
- **Không có thông tin trạng thái tài liệu**: Không rõ phiên bản tài liệu nào mà các thay đổi được thực hiện. Điều này có thể được giảm nhẹ bằng cách bao gồm số phiên bản tài liệu trong payload yêu cầu – sẽ nói thêm sau.

### Payload yêu cầu nên chứa gì?

Thời gian phản hồi ngắn (dưới 500ms) được yêu cầu cho trải nghiệm WYSIWIS (What-You-See-Is-What-I-See) thời gian thực. Có nghĩa là khi người dùng thực hiện chỉnh sửa, tất cả những người tham gia khác nên thấy thay đổi đó được phản ánh trên màn hình của họ trong vòng 500ms. Nếu những người tham gia thấy các phiên bản tài liệu hơi khác nhau hoặc lỗi thời, tính gắn kết của phiên sẽ bị phá vỡ.

Các cập nhật do người tham gia thực hiện nên được truyền đạt một cách nhẹ nhàng, do đó payload yêu cầu cho các cập nhật nên lý tưởng chỉ chứa các thay đổi.

## Kiến trúc mạng / Mô hình giao tiếp

Có hai mô hình phổ biến cho giao tiếp mạng giữa những người tham gia hệ thống groupware:

- **Mô hình client-server**: Server trung tâm; tất cả người tham gia chỉ giao tiếp với server
- **Peer-to-peer**: Không có server trung tâm; tất cả người tham gia đều đóng vai trò vừa là server vừa là client

### Mô hình client-server

Trong mô hình mạng client-server, người tham gia (client) yêu cầu tài nguyên từ một server trung tâm và gửi payload đến đó. Server xử lý các yêu cầu này và cung cấp phản hồi phù hợp.

**Ưu điểm:**
- **Nguồn sự thật tập trung**: Tất cả các cập nhật phải đi qua server trước. Server xác định phiên bản tài liệu mới nhất và nắm giữ nguồn sự thật.
- **Tính mạnh mẽ**: Khi người tham gia mới tham gia hoặc một trong các client hiện tại gặp sự cố (do lỗi, mạng không ổn định, v.v.), tài liệu mới nhất có thể được tải từ server.

**Nhược điểm:**
- **Điểm lỗi đơn**: Server trung tâm là một thành phần quan trọng; nếu nó gặp sự cố, toàn bộ mạng có thể bị gián đoạn.
- **Chi phí**: Chi phí cơ sở hạ tầng và bảo trì cao hơn do cần các server trung tâm mạnh mẽ.
- **Khả năng mở rộng**: Có thể trở thành nút cổ chai nếu số lượng client tăng nhanh mà không có mở rộng phù hợp.

### Mô hình Peer-to-peer (P2P)

Trong mô hình mạng P2P, mỗi người tham gia đóng vai trò vừa là client vừa là server. Các peer giao tiếp trực tiếp với nhau mà không cần server trung tâm.

**Ưu điểm:**
- **Độ trễ thấp hơn**: Mỗi người tham gia giao tiếp trực tiếp với nhau mà không cần người trung gian, dẫn đến độ trễ thấp hơn nói chung.
- **Tiết kiệm chi phí**: Không có server trung tâm, chi phí cơ sở hạ tầng thấp hơn.
- **Phân phối tải**: Khi có nhiều người tham gia tham gia, tải mạng bổ sung được phân phối giữa tất cả những người tham gia, ngăn chặn nút cổ chai.

**Nhược điểm:**
- **Vấn đề đồng bộ hóa**: Không có cơ quan trung ương, khó để người tham gia xác định xem phiên bản tài liệu của họ có phải là phiên bản mới nhất hay không và những cập nhật nào đang thiếu. Mỗi người tham gia cần theo dõi trạng thái tài liệu của các peer và đảm bảo chúng được cập nhật.
- **Đồng thuận phức tạp**: Khi người tham gia mới tham gia hoặc một trong các client hiện tại gặp sự cố (do lỗi, mạng không ổn định, v.v.), thành viên mới phải tìm cách tải phiên bản tài liệu mới nhất từ tất cả các peer.
- **Vẫn cần server**: Vì tài liệu cần được lưu trữ trong cơ sở dữ liệu, vẫn cần server.
- **Bảo mật**: Nếu một người tham gia trở nên không tin cậy, tất cả những người tham gia được kết nối sẽ bị ảnh hưởng.

### Nên sử dụng mô hình nào?

Mặc dù mô hình client-server có vẻ có ít ưu điểm hơn, nhưng việc nguồn sự thật nằm trên server là một thuộc tính chức năng quan trọng tạo nên hoặc phá vỡ toàn bộ hệ thống:

- **Lưu trữ cơ sở dữ liệu**: Trạng thái tài liệu phải được lưu trữ trong cơ sở dữ liệu. Không có server trung tâm để lưu tài liệu thường xuyên, các cập nhật có thể bị mất nếu client ngắt kết nối trước khi lưu tài liệu vào cơ sở dữ liệu.
- **Nguồn sự thật**: Vì người tham gia mới có thể tham gia bất cứ lúc nào, việc có nguồn sự thật trên server đơn giản hóa logic để lấy tài liệu mới nhất một cách đáng tin cậy – người tham gia mới có thể tải tài liệu mới nhất từ một vị trí nhất quán duy nhất, server.
- **Tối ưu hóa cho độ tin cậy và hiệu suất**: Độ tin cậy và hiệu suất là các yếu tố quan trọng nhất cho trải nghiệm cộng tác liền mạch và đảm bảo tất cả người tham gia được cập nhật. Trong thực tế, hầu hết các phiên sẽ không có số lượng lớn người tham gia (> 20) tại bất kỳ thời điểm nào; sẽ chỉ có một vài người tham gia. Chúng ta nên tối ưu hóa cho độ tin cậy và hiệu suất hơn là chi phí server.

Với những lý do này, mô hình client-server được ưa chuộng. Mô hình P2P phù hợp hơn cho các ứng dụng như video chat, nơi mất mát yêu cầu có thể được dung thứ và không phải tất cả dữ liệu phải được lưu trữ.

## Mô hình kiểm soát đồng thời

Có hai loại thao tác cần thực hiện khi thảo luận về trình soạn thảo cộng tác:

- **Cập nhật cục bộ**: Cập nhật được thực hiện trên tài liệu bởi người dùng đang xem nó.
- **Hợp nhất cập nhật từ peer**: Cập nhật được thực hiện trên tài liệu bởi các peer.

Tất cả các cập nhật này phải được hợp nhất vào tài liệu hiện tại. Xung đột có thể phát sinh nếu hai người dùng đang chỉnh sửa cùng một phần của tài liệu (ví dụ: ai đó xóa một câu khi người khác đang thêm một từ vào câu đó).

Kiểm soát đồng thời là hoạt động điều phối các hành động can thiệp hoạt động song song để duy trì tính nhất quán giữa những người tham gia và giải quyết xung đột phát sinh giữa những người tham gia.

Chúng có thể được phân loại rộng rãi thành các loại lạc quan và bi quan:

- **Bi quan**: Các phương pháp bi quan đảm bảo rằng không có xung đột xảy ra. Mục tiêu chính của chúng là tránh không nhất quán. Chúng yêu cầu giao tiếp với các site khác hoặc một điều phối viên trung tâm trước khi bất kỳ thay đổi dữ liệu nào được thực hiện. Giao tiếp này có thể rõ ràng (ví dụ: chính sách điều khiển floor), hoặc ngầm định, nơi chương trình của người dùng xử lý nó trong nền (ví dụ: khóa). Nhìn chung, các phương pháp bi quan không yêu cầu giải quyết xung đột nhưng có độ trễ mạng cao hơn và thời gian phản hồi dài hơn.

- **Lạc quan**: Các phương pháp lạc quan không quan tâm đến việc tránh các cập nhật xung đột. Chúng không yêu cầu giao tiếp trước khi thực hiện thay đổi cục bộ và phù hợp với các kênh giao tiếp có độ trễ cao vì kết quả của hành động người dùng có thể được hiển thị mà không cần chờ một vòng giao tiếp. Người dùng áp dụng các thay đổi ngay lập tức và cập nhật server, sau đó server thông báo cho các peer. Nếu nhiều người tham gia thực hiện thay đổi đồng thời, thuật toán giải quyết xung đột tạo ra các thay đổi bù đắp để đảm bảo mọi người đạt đến trạng thái cuối cùng giống nhau. Các phương pháp lạc quan có thời gian phản hồi cục bộ bằng không/gần bằng không nhưng có thể yêu cầu giải quyết xung đột.

Chỉnh sửa văn bản khác với việc gửi biểu mẫu truyền thống, nơi người dùng có thể chịu đựng các cập nhật mất vài giây để hoàn thành. Các cập nhật văn bản do người dùng thực hiện nên được phản ánh ngay lập tức mà không có độ trễ. Để hỗ trợ cập nhật cục bộ có độ trễ bằng không, client nên duy trì một bản sao của trạng thái tài liệu cục bộ và các cập nhật của người dùng được thực hiện đối với bản sao đó để chúng có thể được phản ánh trên UI của họ ngay lập tức.

Hãy xem xét các cơ chế kiểm soát đồng thời khác nhau, các thuộc tính của chúng, và ưu nhược điểm của chúng.

### Mô hình Last Write Wins

Đối với các ứng dụng web truyền thống như bảng điều khiển quản trị. Nếu hai người dùng sửa đổi cùng một thực thể đồng thời (ví dụ: thay đổi tên của một người), điều kiện đua xảy ra. Tên cuối cùng được lưu trong cơ sở dữ liệu sẽ là tên được gửi bởi yêu cầu đến sau.

Trong tính toán phân tán, hành vi này được gọi là "last write wins". Rõ ràng, "last write wins" sẽ không hoạt động cho một trình soạn thảo cộng tác, ít nhất là ở cấp độ tài liệu. Nó khó có thể được coi là cộng tác!

### Mô hình Floor Control

"Floor control" là một giao thức xác định người dùng nào có quyền kiểm soát (có floor) và cách thay phiên nhau khi nhiều người truy cập một tài nguyên, trong trường hợp này là một tài liệu.

- **Dựa trên token**: Một token lưu chuyển giữa những người tham gia, và chỉ người tham gia đang giữ token mới có thể thực hiện thay đổi. Người tham gia có thể yêu cầu token và chính sách được định nghĩa trước (ví dụ: first-come-first-served, hoặc free-for-all) xác định xem yêu cầu có được cấp hay không.

- **Điều khiển bởi chủ tọa**: Một chủ tọa hoặc điều phối viên được chỉ định cấp và thu hồi quyền truy cập của người tham gia vào tài nguyên.

Người tham gia không có quyền kiểm soát vẫn có thể xem các cập nhật đang được thực hiện theo thời gian thực.

Floor control giúp ngăn chặn xung đột và đảm bảo tương tác có trật tự. Rõ ràng, phương pháp này không đáp ứng các yêu cầu vì chỉ một người tham gia có thể thực hiện chỉnh sửa tại bất kỳ thời điểm nào; các peer phải chờ đến lượt của họ để chỉnh sửa. Một cách giải quyết là cho phép người tham gia tiếp quản quyền kiểm soát token bất cứ lúc nào, nhưng đó không phải là trải nghiệm người dùng tốt cho những người tham gia vẫn đang gõ để có quyền kiểm soát bị lấy đi đột ngột.

### Mô hình Lock

Khóa là khái niệm ngăn chặn truy cập không mong muốn vào dữ liệu (đọc và/hoặc ghi). Trong ngữ cảnh chỉnh sửa cộng tác, khi một trình soạn thảo bắt đầu chỉnh sửa một tài liệu, tài liệu (hoặc các phần của nó) có thể bị khóa để ngăn chặn sửa đổi không mong muốn từ các peer.

Có một số vấn đề cần thảo luận liên quan đến khóa:

- **Độ chi tiết khóa**: Khóa có thể được thực hiện ở cấp độ tài liệu, cấp độ đoạn văn, cấp độ câu, cấp độ từ, v.v. Khóa cấp độ tài liệu về cơ bản là cơ chế "floor control". Độ chi tiết tốt hơn, nhưng điều gì sẽ xảy ra trong khóa cấp độ câu khi đoạn văn chứa câu đó đang bị xóa?

- **Yêu cầu khóa**: Khóa có thể được yêu cầu theo cả cách lạc quan và bi quan.

  - **Khóa bi quan**: Client thực hiện yêu cầu mạng để có được khóa. Client chỉ bắt đầu cho phép sửa đổi sau khi khóa đã được cấp. Có độ trễ mạng liên quan đến việc lấy khóa, vì vậy người dùng sẽ trải nghiệm độ trễ trước khi có thể thực hiện bất kỳ hành động nào, điều này có thể khó chịu.

  - **Khóa lạc quan**: Client cho phép sửa đổi và yêu cầu khóa cùng lúc. Nếu yêu cầu khóa bị từ chối (có thể vì người khác cũng yêu cầu khóa cùng lúc), client sẽ hoàn tác các cập nhật trước khi yêu cầu khóa.

- **Giải phóng khóa**: Sau khi có được khóa, khi nào nó nên được giải phóng? Khóa nên được yêu cầu khi con trỏ được di chuyển hay khi phím được nhấn? Ví dụ, nếu khóa được giải phóng khi con trỏ được di chuyển thì người dùng có thể di chuyển đến một nơi để sao chép văn bản chỉ để bị khóa khỏi việc dán nó vào vị trí trước đó của họ. Mặt khác, nếu khóa được giữ lại quá rộng rãi, người dùng vẫn có thể được cấp khóa ngay cả khi họ không còn cần nó nữa, ví dụ: khóa là dư thừa khi người dùng để tài liệu mở nhưng rời khỏi bàn phím. Xác định ngưỡng nhàn rỗi là khó. Tương tự như floor control, cho phép người dùng tiếp quản quyền kiểm soát khóa bất cứ lúc nào là một cách để giảm nhẹ các vấn đề giải phóng khóa.

Khóa là một cải tiến so với floor control (cũng về mặt kỹ thuật là một loại khóa) và khả thi ở độ chi tiết phù hợp với khóa lạc quan và các chiến lược giải phóng khóa phù hợp do dễ triển khai. Trên thực tế, các ứng dụng chỉnh sửa cộng tác như Quip đã sử dụng mô hình đồng thời dựa trên khóa trong các phiên bản trước của sản phẩm của họ. Khóa thực sự là một phương pháp khả thi cho cộng tác thời gian thực nếu khả năng chỉnh sửa cùng một phần là thấp.

### Mô hình Transaction-based

Một phương pháp transaction-based là một phương pháp lạc quan, nơi người dùng thực hiện thay đổi cục bộ và các thay đổi được xác nhận ở cuối transaction, tương tự như các hệ thống quản lý phiên bản phân tán như Git và Mercurial. Các hệ thống quản lý phiên bản quản lý các thay đổi đối với tài liệu hoặc tài nguyên bằng cách duy trì các phiên bản khác nhau và cho phép người dùng hợp nhất các thay đổi.

Mỗi người dùng có một bản sao của tài liệu trong máy tính của họ và có thể thực hiện các thay đổi cục bộ, không có khóa hoặc hạn chế khác. Các thay đổi không được đẩy ngay lập tức. Khi người dùng hoàn thành cập nhật, các thay đổi được commit và đẩy lên server. Nếu có bất kỳ xung đột nào, các transaction được rollback và người dùng phải giải quyết chúng để cập nhật server.

Phương pháp này có lợi ích là cập nhật cục bộ có độ trễ bằng không và tất cả người tham gia có thể cập nhật tài liệu của họ đồng thời mà không có bất kỳ hạn chế khóa nào. Tuy nhiên, trong phương pháp này, cập nhật không phải thời gian thực – người dùng được yêu cầu đẩy cập nhật của họ một cách rõ ràng và kéo cập nhật từ người khác một cách rõ ràng. Ngoài ra, nó yêu cầu người dùng tự giải quyết xung đột, điều này khó chịu và không hợp lý để mong đợi từ người dùng phổ thông.

### Mô hình Version-detection

Trong mô hình version-detection, trạng thái tài liệu được sao chép trong máy của mỗi người dùng và người tham gia có thể thực hiện thay đổi cục bộ, sau đó được truyền đến các peer càng sớm càng tốt. Với kết nối mạng tốt, người dùng nên thấy cập nhật từ peer trong vòng một giây.

Mỗi yêu cầu cập nhật chứa dữ liệu mới và phiên bản tài liệu mà thay đổi được thực hiện. Khi server nhận được yêu cầu cập nhật, nó đầu tiên kiểm tra xem phiên bản trong yêu cầu có giống với phiên bản hiện tại hay không. Nếu các phiên bản khớp, server cập nhật tài liệu, lưu nó như một phiên bản mới và phát sóng thông tin này cho tất cả các peer để mọi người ở trên phiên bản mới nhất. Nếu chúng khác nhau, thì có "version mismatch" có thể được giải quyết bằng một trong các cách sau:

- **Từ chối yêu cầu**: Điều này tránh phải thực hiện bất kỳ giải quyết xung đột nào nhưng không lý tưởng vì tần suất xảy ra có thể khá thường xuyên khi có nhiều người tham gia đồng thời cập nhật cùng một phần của tài liệu.

- **Bù đắp thay đổi**: Tự động bù đắp các thay đổi để khắc phục version mismatch và đưa hệ thống về trạng thái nhất quán. Trong hầu hết các trường hợp, bù đắp là đơn giản nếu các thay đổi được thực hiện ở các phần khác nhau của tài liệu (có thể không cần bù đắp!). Nếu các thay đổi xung đột, chúng ta có thể sử dụng các phương pháp giải quyết xung đột như Operational Transformations (OT). Mặt khác, nếu Conflict-free Replicated Data Types (CRDTs) được sử dụng, không cần bù đắp.

Mô hình version-detection với bù đắp tận hưởng các lợi ích của cập nhật cục bộ có độ trễ bằng không, tất cả người tham gia có thể cập nhật tài liệu của họ đồng thời theo thời gian thực mà không có bất kỳ hạn chế khóa nào, và cuối cùng sẽ hội tụ về cùng một phiên bản tài liệu nếu có một cách tiếp cận giải quyết xung đột mạnh mẽ.

### Nên sử dụng mô hình kiểm soát đồng thời nào?

Chỉ mô hình version-detection mới có thể đáp ứng tất cả các yêu cầu chỉnh sửa cộng tác thời gian thực vì nó có các thuộc tính sau:

- **Sao chép**: Tài liệu được sao chép trong máy của tất cả người tham gia. Điều này cần thiết để mô hình thực hiện cập nhật lạc quan.
- **Lạc quan và không chặn**: Cập nhật được thực hiện cục bộ, không lo lắng về xung đột. Hành vi lạc quan là cần thiết cho phản hồi độ trễ bằng không trong quá trình cập nhật cục bộ – tốc độ hoặc độ tin cậy của kết nối mạng của bạn sẽ không ảnh hưởng đến tốc độ người dùng có thể gõ.
- **Không khóa**: Toàn bộ tài liệu có sẵn cho mọi người tham gia mọi lúc.
- **Giải quyết xung đột tự động**: Bất kỳ xung đột nào được phát hiện đều được giải quyết tự động trên server. Các cách tiếp cận có thể bao gồm tạo các thay đổi bù đắp và thông báo cho client (OT), hoặc sử dụng các cấu trúc dữ liệu giải quyết xung đột tự động (CRDTs).

Từ quan điểm của mỗi người tham gia, sẽ cảm thấy như thể họ đang chỉnh sửa một tài liệu Word ngoại tuyến – không có độ trễ liên quan khi chỉnh sửa.

## Các cách tiếp cận giải quyết xung đột

Xung đột có thể phát sinh khi hai hoặc nhiều người tham gia đang chỉnh sửa cùng một phần của tài liệu. Hãy xem qua một ví dụ.

Giả sử chúng ta có một tài liệu chứa một từ "ABCDE", và Alice và Bob chỉnh sửa nó cùng lúc:

- Alice xóa ký tự thứ tư "D". Máy tính của cô ấy gửi yêu cầu DEL @3 để chỉ ra việc xóa ký tự thứ tư, ở vị trí 3 (đánh số từ 0).
- Bob xóa ký tự thứ hai "B". Máy tính của anh ấy gửi yêu cầu DEL @1 để chỉ ra việc xóa ký tự thứ hai, ở vị trí 1 (đánh số từ 0).

Server sẽ xử lý cả hai yêu cầu. (Hiện tại, server chỉ đơn giản thực thi các lệnh và chuyển tiếp chúng mà không có xử lý đặc biệt). Kết quả cuối cùng dự định sau cả hai lần xóa là "ACE".

Vì độ trễ mạng không thể đoán trước, một trong hai kịch bản có thể xảy ra:

- **Alice trước**: Server nhận yêu cầu của Alice trước yêu cầu của Bob, dẫn đến việc server xóa ký tự thứ tư rồi ký tự thứ hai "ABCDE" -> "ABCE" -> "ACE". Trong kịch bản này, tài liệu trên server xóa đúng ký tự mà Alice và Bob muốn xóa. Server kết thúc với "ACE".
- **Bob trước**: Server nhận yêu cầu của Bob trước yêu cầu của Alice, dẫn đến việc server xóa ký tự thứ hai rồi ký tự thứ tư: "ABCDE" -> "ACDE" -> "ACD". Lưu ý rằng khi server xử lý yêu cầu của Alice, ký tự thứ tư của tài liệu hiện là "E", nhưng Alice muốn xóa "D". Server kết thúc với "ACD".

Trong cách tiếp cận ngây thơ này, tùy thuộc vào yêu cầu của ai đến server trước, server kết thúc với các trạng thái tài liệu khác nhau.

Trên thực tế, Bob sẽ luôn kết thúc với "ACD" bất kể yêu cầu của ai đến server trước. Hãy nhớ rằng các cập nhật được thực hiện cục bộ trước rồi được gửi đến server để được phát sóng cho những người khác. Vấn đề là các offset phụ thuộc vào trạng thái của tài liệu tại thời điểm một chỉnh sửa được thực hiện. Payload yêu cầu bao gồm các offset nhưng không bao gồm ngữ cảnh mà chúng phụ thuộc, điều này dẫn đến sự phân kỳ.

Đây chỉ là một trong các kịch bản có thể dẫn đến xung đột. Có các kết hợp khác có thể như insertion + insertion, deletion + insertion, deletion + deletion, v.v.

### Thuộc tính giải quyết xung đột

Do đó chúng ta cần một cách tiếp cận giải quyết xung đột tuân thủ các thuộc tính này càng nhiều càng tốt:

- **Hội tụ (Convergence)**: Tất cả các bản sao cuối cùng sẽ đạt đến cùng một trạng thái, với điều kiện là chúng đã nhận và áp dụng cùng một tập hợp các thao tác (trạng thái quiescence).
- **Bảo toàn nhân quả (Causality preservation)**: Đảm bảo rằng thứ tự của các thao tác tôn trọng các mối quan hệ nhân quả giữa chúng. Ví dụ, nếu một thao tác theo logic theo sau một thao tác khác, hệ thống phải áp dụng các thao tác theo thứ tự đó để duy trì tính nhất quán (ví dụ: xóa ký tự sau khi chèn nó).
- **Bảo toàn ý định (Intention preservation)**: Đảm bảo rằng ý định ban đầu của một thao tác được duy trì sau khi các thao tác đồng thời được hợp nhất. Điều này có nghĩa là kết quả của việc hợp nhất các thao tác đồng thời phải phù hợp với những gì người dùng mong đợi các thao tác của họ đạt được, ngay cả khi có xung đột. Ví dụ: Alice làm toàn bộ câu in đậm và Bob thêm một từ vào câu cùng lúc, kết quả cuối cùng nên là câu bao gồm cả từ của Bob đều in đậm.

Hai cách tiếp cận giải quyết xung đột phổ biến được sử dụng:

- **Operational Transformations (OT)**: OT tính đến ngữ cảnh tại thời điểm chỉnh sửa và biến đổi các thao tác tương ứng (ví dụ: bằng cách sửa đổi các offset của insertions/deletions).
- **Conflict-free Replicated Data Types (CRDTs)**: CRDTs thực thi việc sử dụng các cấu trúc dữ liệu trong đó các cập nhật là giao hoán và kết hợp sao cho thứ tự của các thao tác không quan trọng.

**Lưu ý:** Giải thích chi tiết từng cách tiếp cận giải quyết xung đột nằm ngoài phạm vi của bài viết này (không có đủ thời gian trong phỏng vấn). Tuy nhiên, bạn nên có thể giải thích các nguyên tắc chung bằng một ví dụ. Chúng tôi sẽ giải thích cách mỗi cách tiếp cận hoạt động, cung cấp ví dụ và liên kết đến tài nguyên để bạn đọc thêm.

### Operational Transformations (OT)

OT ban đầu được phát triển cho chỉnh sửa cộng tác các tài liệu văn bản, cho phép nhiều người dùng chỉnh sửa đồng thời mà không có xung đột. Nó duy trì tính nhất quán của trạng thái tài liệu giữa các client khác nhau bằng cách biến đổi các thao tác dựa trên ngữ cảnh của các thao tác đồng thời khác.

Các hệ thống OT thường sử dụng mô hình lưu trữ tài liệu sao chép, nơi mỗi client duy trì một bản sao cục bộ của tài liệu. Người dùng hoạt động trên các bản sao cục bộ của họ, và các thay đổi được truyền đến các client khác. Khi một client nhận thay đổi từ client khác, nó áp dụng các hàm biến đổi để đảm bảo rằng tài liệu cục bộ vẫn nhất quán với các cập nhật.

Các thành phần chính của OT bao gồm:

- **Thao tác (Operations)**: Đây là các hành động cơ bản mà người dùng thực hiện, chẳng hạn như chèn, xóa hoặc sửa đổi văn bản. Mỗi thao tác được liên kết với một vị trí trong tài liệu.
- **Hàm biến đổi (Transformation functions)**: Các hàm này xác định cách điều chỉnh các thao tác khi chúng xung đột. Ví dụ, nếu hai người dùng chèn văn bản ở cùng một vị trí, hàm biến đổi sẽ giải quyết xung đột để duy trì trạng thái tài liệu nhất quán.
- **Thuật toán điều khiển (Control algorithms)**: Các thuật toán này quản lý chuỗi và ngữ cảnh của các phép biến đổi. Chúng quyết định thao tác nào nên được biến đổi chống lại các thao tác khác dựa trên mối quan hệ nhân quả của chúng, đảm bảo rằng thứ tự của các thao tác tôn trọng ý định của mỗi người dùng.

Hãy xem lại ví dụ Alice và Bob và xem cách áp dụng OT có thể giải quyết vấn đề.

- **Alice trước Bob**: Server nhận yêu cầu của Alice trước yêu cầu của Bob, dẫn đến việc server xóa ký tự thứ tư rồi ký tự thứ hai "ABCDE" -> "ABCE" -> "ACE". Trong kịch bản này, tài liệu trên server xóa đúng các ký tự mà Alice và Bob muốn xóa. Tuy nhiên, máy tính của Bob nhận ra rằng thay đổi của Alice được thực hiện trước khi xóa của Bob, do đó nó biến đổi thay đổi của Alice từ DEL @3 -> DEL @2 vì Bob đã xóa một ký tự trước đó. Bob kết thúc với "ACE".
- **Bob trước Alice**: Server nhận yêu cầu của Bob trước yêu cầu của Alice, dẫn đến việc server xóa ký tự thứ hai: "ABCDE" -> "ACDE". Khi server nhận yêu cầu của Alice, nó nhận ra rằng thay đổi của Alice được thực hiện trước khi xóa của Bob, do đó nó biến đổi thay đổi của Alice từ DEL @3 -> DEL @2 để tính cho việc Bob đã xóa một ký tự trước đó. Server xóa đúng "D" (ký tự thứ ba) và chuyển thao tác đã biến đổi này cho Bob. Cả server và Bob đều kết thúc với "ACE".

Cả server và client đều có thể thực hiện OT và phải xử lý tất cả các cách mà insertion, deletion và formatting changes có thể được ghép đôi và biến đổi chống lại nhau. Ví dụ trên cho thấy cách một deletion được biến đổi chống lại một deletion. Một số ví dụ khác về các phép biến đổi:

- **Formatting được mở rộng khi được biến đổi chống lại insertions**: FORMAT BOLD @10-20 được biến đổi chống lại INS "ABC" @15 kết quả là FORMAT BOLD @10-23.
- **Không phải tất cả các thay đổi sẽ xung đột và trong những trường hợp đó không yêu cầu biến đổi**: Ví dụ: FORMAT BOLD @10-20 và FORMAT ITALIC @15-25 không xung đột vì văn bản có thể vừa in đậm vừa in nghiêng cùng lúc.

Làm thế nào server biết liệu các yêu cầu của Alice và Bob được thực hiện với hay không tính đến thay đổi của bên kia và liệu nó có phải thực hiện bất kỳ biến đổi nào không? Mỗi khi một cập nhật được thực hiện trên server và tài liệu được sửa đổi, tài liệu được lưu như một phiên bản mới (ví dụ: sử dụng timestamps hoặc số nguyên tăng đơn điệu). Timestamps không phải là lựa chọn tốt vì thời gian máy có thể bị thao túng dẫn đến thứ tự không đúng khi sắp xếp theo thời gian, số nguyên dương tăng đơn điệu được ưa chuộng.

Yêu cầu và phản hồi có thể bao gồm số phiên bản tài liệu để cả server và client biết phiên bản tài liệu mà bên kia đang xem khi yêu cầu được thực hiện và có thể xác định chính xác liệu các thao tác có yêu cầu biến đổi hay không.

**Phân tích OT**: Hãy xem cách OT đáp ứng các thuộc tính giải quyết xung đột:

- **Hội tụ**: OT sử dụng các hàm biến đổi để sửa đổi các thao tác sao cho chúng có thể được áp dụng nhất quán trên tất cả các bản sao, ngay cả khi chúng đến theo thứ tự khác nhau. Ý tưởng cốt lõi là nếu hai thao tác xung đột, các hàm biến đổi điều chỉnh một hoặc cả hai thao tác để đảm bảo chúng có thể được áp dụng theo bất kỳ thứ tự nào nhưng vẫn dẫn đến cùng trạng thái cuối cùng.
- **Bảo toàn nhân quả**: Các hệ thống OT thường sử dụng theo dõi lịch sử nhân quả để đảm bảo rằng các thao tác được áp dụng theo thứ tự tôn trọng các phụ thuộc nhân quả của chúng. Điều này thường được thực hiện bằng cách gắn thẻ các thao tác bằng siêu dữ liệu, chẳng hạn như timestamps hoặc số phiên bản, cho biết mối quan hệ nhân quả của chúng.
- **Bảo toàn ý định**: Payload OT thường bao gồm ý định lệnh và ngữ cảnh (số phiên bản tài liệu). Các hàm biến đổi xem xét ngữ cảnh trong đó một thao tác ban đầu được áp dụng. Lệnh cùng với nhận thức về ngữ cảnh giúp bảo toàn ý định ban đầu ngay cả khi tài liệu đã thay đổi do các thao tác đồng thời khác.

OT hoạt động tốt cho các tài liệu dựa trên văn bản nhưng có thể kém hiệu quả hơn cho các loại cấu trúc dữ liệu khác, chẳng hạn như dữ liệu phân cấp hoặc không tuyến tính. Triển khai OT cho các loại dữ liệu này yêu cầu nỗ lực và tùy chỉnh bổ sung.

Có nhiều triển khai của các thuật toán OT và các mô hình nhất quán khác nhau, điều này nằm ngoài phạm vi của bài viết này. Nếu bạn quan tâm, hãy xem các liên kết sau:

- What's different about the new Google Docs: Conflict resolution
- Operational Transformations as an algorithm for automatic conflict resolution
- Visualization of OT with a central server

### Conflict-free Replicated Data Types (CRDTs)

Nếu bạn đang tự hỏi – tại sao sử dụng offset indices cho các cập nhật khi chúng được ghép nối chặt chẽ với trạng thái tài liệu hiện tại và phải trải qua rắc rối giải quyết xung đột với các thuật toán phức tạp như OT? Tại sao không sử dụng payload hoặc cấu trúc dữ liệu khác cung cấp thêm thông tin về cập nhật và làm cho việc hợp nhất cập nhật dễ dàng hơn? Đó chính xác là những gì Conflict-free Replicated Data Types (CRDTs) nhằm mục đích làm.

CRDTs là các cấu trúc dữ liệu tiên tiến được thiết kế cho các hệ thống phân tán, cho phép nhiều người dùng hoặc ứng dụng cập nhật dữ liệu chia sẻ đồng thời mà không cần điều phối và cuối cùng hội tụ đến cùng một trạng thái (strong eventual consistency) khi tất cả các cập nhật đã được nhận và áp dụng. Thay vì giải quyết xung đột bằng OT, CRDTs được xây dựng sao cho các thao tác được thực hiện trên dữ liệu vốn không xung đột hoặc có thể được giải quyết tự động một cách nhất quán.

CRDTs có các thuộc tính sau:

- **Cập nhật đồng thời**: CRDTs cho phép cập nhật độc lập trên nhiều bản sao của dữ liệu. Mỗi bản sao có thể được sửa đổi mà không cần điều phối với những bản sao khác, làm cho chúng lý tưởng cho môi trường nơi kết nối mạng có thể không liên tục. Cập nhật có thể được truyền bằng giao thức gossip mà không cần cơ quan trung ương.
- **Cập nhật tăng đơn điệu**: Cập nhật cho CRDT phải tăng đơn điệu, đảm bảo rằng các giá trị mới luôn lớn hơn hoặc khác biệt với các giá trị trước đó. Điều này cho phép tiến triển rõ ràng của các thay đổi trạng thái.
- **Thao tác giao hoán và kết hợp**: Các thao tác trong CRDT phải giao hoán (Thứ tự không quan trọng -> A + B + C === C + B + A), kết hợp (Nhóm không quan trọng -> (A + B) + C === A + (B + C)). Điều này đảm bảo rằng tất cả các bản sao, ngay cả khi chúng nhận các thao tác theo thứ tự khác nhau hoặc hợp nhất trạng thái ở các thời điểm khác nhau, sẽ kết thúc ở cùng một trạng thái.
- **Giải quyết xung đột tự động**: CRDTs kết hợp các thuật toán được định nghĩa trước (ví dụ: last writer wins) tự động giải quyết các không nhất quán có thể phát sinh từ các cập nhật đồng thời. Điều này có nghĩa là ngay cả khi các bản sao khác nhau thực hiện thay đổi xung đột, CRDT có thể hợp nhất các thay đổi này mà không cần can thiệp thủ công của người dùng.
- **Nhất quán cuối cùng**: Mặc dù các bản sao có thể có trạng thái khác nhau tại bất kỳ thời điểm nào, CRDTs đảm bảo rằng tất cả các bản sao cuối cùng sẽ hội tụ đến cùng trạng thái cuối cùng một khi tất cả các cập nhật đã được truyền, bất kể thứ tự nhận các cập nhật này. Điều này thường được gọi là "strong eventual consistency", đảm bảo rằng không có trạng thái không nhất quán được giữ.

Mô hình CRDT hơi giống Git – mỗi nhà phát triển trong tổ chức có một bản sao của kho lưu trữ và được phép thực hiện thay đổi cục bộ. Cuối ngày, các nhà phát triển có thể hợp nhất thay đổi với mọi nhà phát triển khác theo cách họ muốn: theo cặp, round-robin hoặc thông qua kho lưu trữ trung tâm. Một khi tất cả các hợp nhất hoàn tất, mọi nhà phát triển sẽ có cùng trạng thái. Tuy nhiên, không giống Git, CRDT quy định một cách để hợp nhất xung đột tự động và có thể hợp nhất các thay đổi không theo thứ tự.

**Ví dụ về CRDT – Grow-only set**: Một ví dụ về CRDT là grow-only set. Grow-only set là một tập hợp không có thứ tự chỉ cho phép thêm các phần tử duy nhất. Nó là một CRDT vì:

- Tập hợp có thể được sao chép.
- Mỗi bản sao có thể thêm bất kỳ phần tử nào nó muốn và việc thêm là một cập nhật tăng đơn điệu.
- Mỗi bản sao có thể được hợp nhất lại với nhau theo bất kỳ thứ tự nào.
- Một khi tất cả các hợp nhất hoàn tất, tất cả các bản sao sẽ có cùng nội dung (hợp của tất cả các tập hợp riêng lẻ).

**Biểu diễn văn bản trong CRDTs**: Các tài liệu văn bản cộng tác có thể được biểu diễn bằng sequence CRDTs như lists (ví dụ: Linear Sequences và Replicated Growable Array) và trees. Không ngạc nhiên, text CRDTs phức tạp hơn để triển khai so với grow-only set. Cola là một text CRDT được viết bằng Rust, nhưng cấu trúc dữ liệu có thể được triển khai bằng bất kỳ ngôn ngữ nào.

Chỉnh sửa văn bản cũng liên quan đến xóa. Làm thế nào chúng ta có thể biểu diễn deletion trong CRDTs? Mẹo là theo dõi deletions bằng cách sử dụng hai cấu trúc dữ liệu grow-only riêng biệt, một để theo dõi insertion và một để theo dõi deletion (được gọi là tombstone markers). Giá trị kết quả là các mục trong tập hợp insertion trừ các mục trong tập hợp deletion. CRDTs phức tạp thường được kết hợp từ các CRDTs nhỏ hơn, điều này giúp bảo toàn các thuộc tính CRDT rất nhiều.

**Phân tích CRDTs**: Hãy xem cách CRDTs đáp ứng các thuộc tính giải quyết xung đột:

- **Hội tụ**: Các thao tác CRDT được thiết kế để giao hoán và kết hợp, có nghĩa là thứ tự và nhóm trong đó các thao tác được áp dụng không ảnh hưởng đến trạng thái cuối cùng. Đây là lý do chính tại sao tất cả các bản sao hội tụ đến cùng một trạng thái.
- **Bảo toàn nhân quả**: Các thao tác được áp dụng cho các bản sao khác theo cách tôn trọng nhân quả. Ví dụ, các thao tác có thể được truyền theo bất kỳ thứ tự nào, nhưng một thao tác có thể được đệm cho đến khi tất cả các thao tác nhân quả liên quan trước đó đã được áp dụng. Ví dụ: một deletion chỉ có hiệu lực cho đến khi insertion đã diễn ra. Trong Last-Writer-Wins Register (LWW-Register), các cập nhật được gắn thẻ bằng timestamps, đảm bảo rằng cập nhật gần đây nhất (theo nhân quả) thắng.
- **Bảo toàn ý định**: CRDTs kết hợp các chiến lược giải quyết xung đột được định nghĩa trước nhằm bảo toàn ý định người dùng. Các chiến lược này thường cụ thể cho ứng dụng và đảm bảo rằng trạng thái đã hợp nhất phản ánh ý định kết hợp của tất cả các thao tác đồng thời. Ngữ nghĩa cụ thể của các thao tác CRDT được tạo ra để đảm bảo rằng, khi hai thao tác xung đột, việc giải quyết bảo toàn các khía cạnh có ý nghĩa nhất của mỗi thao tác. Tuy nhiên, có một số chủ quan và phụ thuộc rất nhiều vào triển khai và trường hợp sử dụng.

**Nhược điểm của CRDTs**: Mặc dù CRDTs hiện đại hơn OT, nhưng nó đi kèm với một số nhược điểm:

- **Chi phí siêu dữ liệu**: CRDTs thường yêu cầu siêu dữ liệu bổ sung để theo dõi các thao tác, phiên bản hoặc định danh duy nhất. Siêu dữ liệu này có thể tăng theo thời gian, dẫn đến yêu cầu lưu trữ tăng, đặc biệt trong các hệ thống quy mô lớn hoặc với các kiểu dữ liệu phức tạp.
- **Kích thước tăng liên tục**: CRDTs có trạng thái tăng đơn điệu, thường phải theo dõi các loại bỏ không xuất hiện trong kết quả trực quan cuối cùng. Điều này có nghĩa là dữ liệu sẽ chỉ tăng theo thời gian. Cơ chế thu gom rác hoặc dọn dẹp có thể được sử dụng nhưng chúng có thể khó kỹ thuật để triển khai mà không gây ra không nhất quán trong các bản sao.
- **Giải quyết xung đột**: Mặc dù CRDTs được thiết kế để giải quyết xung đột bằng cách hợp nhất các cập nhật đồng thời theo cách được định nghĩa trước, việc giải quyết xung đột tự động này có thể không phải lúc nào cũng phù hợp với ngữ nghĩa ứng dụng mong muốn, dẫn đến kết quả không mong đợi.

CRDTs hoàn toàn bỏ qua nhu cầu bảo toàn nhân quả vì các cập nhật có thể được hợp nhất theo bất kỳ thứ tự nào và vẫn hội tụ đến cùng trạng thái cuối. Liệu CRDTs có thể bảo toàn ý định hay không phụ thuộc vào chiến lược giải quyết xung đột và triển khai được chọn.

### Nên sử dụng cách tiếp cận giải quyết xung đột nào?

Cả OT và CRDTs đều được thiết kế để quản lý các cập nhật đồng thời đối với dữ liệu chia sẻ theo cách duy trì tính nhất quán trên tất cả các bản sao, nhưng chúng làm như vậy bằng các phương pháp luận khác nhau và với các đánh đổi khác nhau.

- **Hội tụ**: OT có thể đảm bảo hội tụ nhưng yêu cầu xử lý cẩn thận hơn về thứ tự thao tác và ngữ cảnh. Nó thường yêu cầu server trung tâm hoặc giao thức giao tiếp được điều phối chặt chẽ hơn để đảm bảo tính nhất quán. CRDTs được thiết kế để đảm bảo nhất quán cuối cùng giữa các bản sao và sẽ hội tụ đến cùng trạng thái miễn là chúng nhận được tất cả các cập nhật. CRDTs vượt trội ở đây vì nó có đảm bảo hội tụ mạnh hơn.
- **Độ phức tạp kỹ thuật**: Triển khai CRDTs cho các cấu trúc dữ liệu phức tạp hoặc phân cấp có thể là thách thức, yêu cầu thiết kế cẩn thận để đảm bảo rằng các thao tác duy trì các thuộc tính mong muốn. Triển khai OT cũng phức tạp, đặc biệt khi thiết kế các hàm biến đổi phải xử lý tất cả các xung đột có thể và các thao tác đồng thời. Mặc dù mô hình nhất quán của CRDTs dễ hiểu hơn, nhưng khó hiểu và triển khai CRDTs cho cấu trúc văn bản. Trong ngữ cảnh chỉnh sửa văn bản, OT dẫn đầu.
- **Hệ sinh thái**: OT là một công nghệ trưởng thành và đã được triển khai trong một số hệ thống chỉnh sửa cộng tác nổi tiếng với nhiều thư viện và công cụ trưởng thành có sẵn – Google Docs chính nó sử dụng OT. CRDTs là đứa trẻ mới trong khối, nhưng đã được nghiên cứu kỹ trong nhiều năm và nhiều thư viện triển khai CRDTs đã được tạo ra. Figma, một phần mềm chỉnh sửa thiết kế cộng tác sử dụng CRDTs. Không có người chiến thắng rõ ràng về mặt hệ sinh thái vì cả hai cách tiếp cận đều đã được nghiên cứu kỹ (và chỉ trích).

Nhìn chung, không có lựa chọn nào vượt trội rõ ràng. Cả CRDTs và OT đều có thể được sử dụng để triển khai trình soạn thảo cộng tác. CRDTs là mục đích chung trong khi OT có nguồn gốc từ chỉnh sửa tài liệu. Mặc dù CRDT mới hơn và thời thượng hơn, OT đã trưởng thành và xuất sắc trong các ứng dụng chỉnh sửa cộng tác thời gian thực nơi độ trễ thấp, phản hồi tức thì và kiểm soát chi tiết về ý định người dùng là quan trọng.

Phần còn lại của bài viết giả định việc sử dụng OT như cách tiếp cận giải quyết xung đột. Lý do chính là Google Docs chính nó được triển khai bằng OT, vì vậy cũng có nhiều tài nguyên hơn về triển khai trình soạn thảo văn bản cộng tác bằng OT so với CRDTs. Cũng dễ giải thích cách OT hoạt động so với text CRDTs, có cấu trúc rất phức tạp.

## Giao thức cộng tác

Chúng ta đã thảo luận về các cách tiếp cận giải quyết xung đột, nhưng đó chỉ là một phần của câu chuyện. Có các câu hỏi chưa được trả lời khác liên quan đến chỉnh sửa cộng tác bằng OT:

- **Lịch trình yêu cầu**: Khi nào các yêu cầu cập nhật được gửi? Vào mỗi lần gõ phím, sau khi người dùng đã dừng gõ, hay điều gì khác? Nếu người dùng thực hiện nhiều cập nhật liên tiếp, tất cả chúng có nên được gửi đến server khi chúng được thực hiện hay có cách tốt hơn để lên lịch chúng không?
- **Nhiều người tham gia**: Các ví dụ OT ở trên minh họa cách các phép biến đổi hoạt động cho hai người tham gia. Điều gì xảy ra khi có nhiều hơn hai người tham gia trong phiên và các thao tác phải được biến đổi chống lại nhiều peer?
- **Người tham gia tham gia**: Làm thế nào người dùng tham gia một phiên chỉnh sửa giữa chừng bắt đầu cập nhật bản sao của họ và nhận cập nhật từ những người khác?

Một giao thức cộng tác có thể được thiết kế để trả lời những câu hỏi này. Có thể hữu ích khi thử trực quan hóa tương tác này của OT với server trung tâm trước khi đọc tiếp.

### Server trung tâm

Mặc dù OT không yêu cầu server trung tâm ở cốt lõi của nó, việc có server trung tâm đơn giản hóa một số thứ.

Kiến trúc server trung tâm làm cho việc client đồng bộ với server trở nên đơn giản. Vai trò của server là nhận cập nhật và đóng vai trò là cơ quan của trạng thái tài liệu, biến đổi các thao tác khi client gửi yêu cầu xung đột với tài liệu mới nhất. Server cũng có thể từ chối các thao tác nếu payload không hợp lệ hoặc nếu thao tác được thực hiện trên phiên bản tài liệu quá cũ, thao tác quá khó biến đổi, hoặc có quá nhiều thao tác cần biến đổi.

Khi server nhận được yêu cầu cập nhật, nó sẽ phát sóng cập nhật cho các client được kết nối. Client không cần quan tâm đến có bao nhiêu client peer khác. Nó dựa vào server để thông báo cho chính nó về các thay đổi cần thực hiện. Từ quan điểm của client, việc có N client peer (trong đó N là số peer) lần lượt mỗi giây để thực hiện cập nhật theo kiểu round robin tương đương với một client peer duy nhất thực hiện cập nhật mỗi giây. Đối với một client, có một peer giống như có mười peer. Điều này cho phép chúng ta đạt được đồng bộ hóa N chiều bằng cách chạy N đồng bộ hóa hai bên độc lập giữa mỗi cặp client-server. Client chỉ phải tập trung vào đồng bộ hóa với server, và server có thể xử lý tất cả client như nhau; không có client đặc biệt để xem xét.

Những người tham gia tham gia giữa chừng sẽ được cung cấp phiên bản tài liệu tại thời điểm yêu cầu. Từ điểm đó trở đi, họ là một client được kết nối và có thể gửi và nhận cập nhật như bất kỳ người tham gia nào khác, miễn là các cập nhật được nhận theo thứ tự sau khi tải tài liệu ban đầu.

### Lưu trữ tài liệu dưới dạng log phiên bản

Tài liệu có thể được lưu trữ dưới dạng log chỉ thêm vào các thao tác/thay đổi tương tự như mô hình Event Sourcing. Bất kỳ phiên bản nào của tài liệu đều có thể được tái tạo bằng cách phát lại các thao tác từ đầu cho đến thời điểm đó. Do đó, phiên bản mới nhất của tài liệu có thể được lấy bằng cách phát lại tất cả các thao tác từ đầu. Phương pháp lưu trữ dữ liệu này cũng cho phép client xem lịch sử phiên bản của tài liệu.

| Số phiên bản | Người dùng | Thao tác | Timestamp | Trạng thái tài liệu (không được lưu) |
|--------------|------------|----------|-----------|--------------------------------------|
| 0 | N/A | N/A | 2024-08-03 10:00 | <EMPTY> |
| 1 | Charlie | INS "Hello" @0 | 2024-08-03 10:05 | "Hello" |
| 2 | Alice | INS " world" @5 | 2024-08-03 10:10 | "Hello world" |
| 3 | Bob | INS "!" @11 | 2024-08-03 10:15 | "Hello world!" |

Lưu ý rằng trạng thái tài liệu không được lưu trong mỗi mục log vì nó có thể được suy ra từ các thao tác trước đó.

Lưu trữ dưới dạng log là cần thiết vì một số client có thể cực kỳ lỗi thời và cần bắt kịp với tài liệu hiện tại. Hãy tưởng tượng kịch bản nơi người dùng ngắt kết nối khỏi phiên cộng tác và để tab mở. Khi họ kết nối lại vào ngày hôm sau và những người khác đã thực hiện cập nhật kể từ đó, khi kết nối lại, client gửi số phiên bản tài liệu lỗi thời của họ cho phép server xác định các thay đổi chi tiết kể từ phiên bản tài liệu đó và phản hồi với danh sách các thao tác cần được thực hiện trên client, cũng có thể cần biến đổi.

Client tham gia phiên chỉnh sửa của tài liệu không rỗng không cần tải toàn bộ log từ đầu; server phản hồi với trạng thái hiện tại của tài liệu. Các phiên bản tài liệu tiếp theo có thể được tính toán thông qua việc áp dụng các thao tác mới (cả cục bộ và từ peer) vào trạng thái tài liệu phiên ban đầu.

Không được minh họa ở trên, nhưng mỗi mục log có thể chứa nhiều thao tác.

### Khi nào gửi yêu cầu cập nhật

Khi nào các yêu cầu cập nhật nên được gửi? Các yêu cầu cập nhật có nên được gửi vào mỗi lần gõ phím, sau khi người dùng đã dừng gõ, hay điều gì khác?

- **Mỗi lần gõ phím**: Gửi một yêu cầu mỗi lần gõ phím. Không tốt vì nó có thể gây căng thẳng cho server và nhiều log thao tác có khả năng dư thừa được tạo ra.
- **Debouncing**: Gửi yêu cầu sau khi người dùng đã dừng gõ trong một khoảng thời gian ngắn (ví dụ: 300ms). Có thể không lý tưởng cho người dùng gõ nhiều mà không dừng vì họ có thể mất dữ liệu nếu trình duyệt của họ gặp sự cố trước khi cập nhật được gửi đi.
- **Throttling**: Gửi yêu cầu mỗi khoảng thời gian cố định (ví dụ: 300ms) trong quá trình gõ liên tục. Có vẻ khả thi nhưng khó xác định giá trị thời gian throttle.

Không có chiến lược nào trong số này thực sự khả thi vì tất cả chúng cho phép người dùng gửi yêu cầu song song, có nghĩa là nhiều yêu cầu đang trong trạng thái in-flight cùng lúc. Đây là vấn đề vì server không được đảm bảo nhận các yêu cầu theo thứ tự chúng được gửi, điều này có thể dẫn đến điều kiện đua và các thao tác không thể thực hiện được.

Có cách để giải quyết các yêu cầu không theo thứ tự, nhưng chúng không đơn giản. Client có thể bao gồm một số nguyên tăng đơn điệu cho mỗi yêu cầu trong phiên nhưng server phải theo dõi yêu cầu cuối cùng được gửi cho đến nay và nếu nó nhận được yêu cầu không theo thứ tự, trì hoãn yêu cầu tương lai, sau đó chờ yêu cầu bị thiếu (đệm các thao tác tương lai).

Một cách thanh lịch được Google Docs thực hiện là đảm bảo rằng mỗi người dùng chỉ có tối đa một yêu cầu cập nhật đang trong trạng thái in-flight (còn gọi là pending) bằng cách sử dụng bộ đệm cập nhật cục bộ (một hàng đợi). Bộ đệm cập nhật cục bộ được xóa và các thao tác trong bộ đệm được gửi đến server, dưới một trong các kịch bản sau:

- Nếu không có yêu cầu đang chờ, sau một khoảng thời gian nhàn rỗi ngắn (~200ms)
- Nếu có yêu cầu đang chờ, khi yêu cầu đang chờ đã trả về

Khi người dùng bắt đầu gõ:

1. Các thao tác của người dùng được phản ánh cục bộ trên máy tính client và được thêm vào bộ đệm cập nhật cục bộ
2. Sau một khoảng thời gian ngắn, một yêu cầu được thực hiện bao gồm các thao tác trong bộ đệm cập nhật cục bộ
3. Bộ đệm cập nhật cục bộ được xóa khi gửi yêu cầu và bất kỳ cập nhật cục bộ mới nào được thực hiện trong khi có yêu cầu đang chờ đều được thêm vào bộ đệm cập nhật cục bộ
4. Nếu bộ đệm cập nhật cục bộ không rỗng, nó chỉ gửi yêu cầu tiếp theo sau khi nhận được phản hồi cho yêu cầu hiện tại từ server, ngay cả khi khoảng thời gian nhàn rỗi đã trôi qua

Điều này lặp lại cho đến khi bộ đệm cập nhật cục bộ rỗng (khi người dùng đã dừng gõ) và không còn thao tác nào để gửi đến server.

**Kết nối nhanh vs chậm**: Vì chỉ có thể có một yêu cầu cập nhật đang chờ, tần suất yêu cầu phụ thuộc rất nhiều vào tốc độ kết nối của client.

- **Kết nối nhanh**: Client có tốc độ kết nối mạng nhanh hơn sẽ gửi yêu cầu và nhận phản hồi nhanh hơn, dẫn đến yêu cầu thường xuyên hơn và mỗi yêu cầu chứa payload nhỏ hơn. Bộ đệm cập nhật cục bộ sẽ được xóa thường xuyên hơn.
- **Kết nối chậm**: Client có tốc độ kết nối mạng chậm hơn sẽ thấy ít yêu cầu hơn và mỗi yêu cầu sẽ chứa payload lớn hơn. Bộ đệm cập nhật cục bộ sẽ được xóa ít thường xuyên hơn.

Bằng cách sử dụng bộ đệm cập nhật cục bộ để giữ các thao tác cục bộ và chỉ có một yêu cầu đang chờ mỗi client, client đảm bảo rằng các thao tác được gửi theo thứ tự và server có thể xử lý ngay yêu cầu của client khi nhận được, biết rằng mọi yêu cầu từ client là yêu cầu mới nhất.

### Độ chi tiết thao tác

Độ chi tiết thao tác phù hợp là độ chi tiết không dẫn đến quá nhiều thao tác nhưng cũng cho phép phân biệt giữa các ý định. Xem xét các kịch bản sau:

- Nếu người dùng gõ liên tục, sẽ hiệu quả hơn khi thực hiện một thao tác chèn duy nhất chứa nhiều ký tự thay vì một thao tác chèn mỗi ký tự.
- Nếu người dùng giữ phím backspace và xóa nhiều ký tự, sẽ hiệu quả hơn khi thực hiện một thao tác xóa duy nhất chứa các ký tự đã xóa thay vì một thao tác xóa mỗi ký tự.
- Nếu người dùng gõ một số ký tự, nhận ra có lỗi chính tả, xóa các ký tự lỗi, sau đó gõ lại, các hành động này tạo thành "gõ liên tục" và có thể được hợp nhất thành một thao tác chèn duy nhất. Trong trường hợp này, khi các thao tác được gửi đến server, server không thấy bất kỳ xóa nào cả.

Các hướng dẫn sau được chọn:

- **Hợp nhất các phạm vi liên tục**: Các thao tác trên các phạm vi liên tục có thể được kết hợp/hợp nhất thành một thao tác duy nhất cùng loại.
- **Một thao tác mỗi ý định**: Mỗi ý định (Chèn, Xóa, Định dạng) sẽ là một loại thao tác khác nhau trừ khi chúng là một phần của gõ liên tục.
- **Hợp nhất các hành động gõ liên tục**: Các sự kiện gõ liên tục bao gồm gõ tiến, xóa lùi và xóa tiến.

### Payload yêu cầu cập nhật

Không được đề cập rõ ràng, nhưng mỗi payload cập nhật có thể chứa nhiều thao tác. Trên các kết nối mạng chậm hơn nơi round-trip của yêu cầu mất nhiều thời gian hơn, có cửa sổ lớn hơn cho người dùng để thực hiện cập nhật cục bộ và đôi khi có thể bao gồm các loại thao tác khác nhau, không chỉ insertions.

Trong các sơ đồ mạng trước đó, các yêu cầu cập nhật chỉ hiển thị một thao tác duy nhất, nhưng các yêu cầu trên Google Docs thực sự bao gồm một mảng các thao tác, đó là tất cả các thao tác trong bộ đệm cập nhật. Server lặp qua mảng các thao tác theo thứ tự và biến đổi chúng khi cần thiết.

Bằng cách cho phép yêu cầu cập nhật chứa một mảng các thao tác, bộ đệm được xóa thường xuyên hơn và khả năng mất các thay đổi chưa được gửi (có thể do sự cố hoặc đóng tab) thấp hơn.

## Kết hợp lại với nhau

Chúng ta đã giải thích ở trên cách kiến trúc client-server có thể mở rộng tốt cho số lượng lớn người tham gia. Do đó, chúng ta có thể tập trung vào giao tiếp giữa client và server và thông tin mỗi bên theo dõi.

Mỗi client theo dõi các thông tin sau:

- **Phiên bản tài liệu mới nhất**: Định danh của phiên bản mới nhất được gửi từ server đến client. Google Docs sử dụng số nguyên tăng đơn điệu làm id/số phiên bản tài liệu. Giá trị này được bao gồm trong payload yêu cầu và phản hồi của mỗi yêu cầu cập nhật.
- **Bộ đệm cập nhật cục bộ**: Các thay đổi (thao tác) đã được thực hiện cục bộ và chưa được gửi đến server. Đây là bộ đệm cập nhật được giải thích trước đó.
- **Bộ đệm cập nhật đã gửi**: Các thay đổi (thao tác) đã được thực hiện cục bộ, đã gửi đến server, nhưng chưa được server xác nhận. Theo dõi các thao tác đã gửi là cần thiết vì yêu cầu có thể thất bại và client nên thử lại yêu cầu nếu yêu cầu thất bại.
- **Log cập nhật**: Các thay đổi (thao tác) đã commit cho tài liệu kể từ phiên bản tài liệu được khởi tạo. Các thay đổi này có thể là cập nhật của người dùng đã được xác nhận hoặc cập nhật của peer đã được đẩy đến client bởi server. Các thao tác có thể đã được biến đổi trên server, hoặc được biến đổi trên client tùy thuộc vào thứ tự cập nhật.
- **Trạng thái tài liệu ban đầu**: Trạng thái của tài liệu khi client lần đầu tham gia phiên chỉnh sửa.
- **Trạng thái tài liệu**: Trạng thái hiện tại của tài liệu được hiển thị trên client. Điều này có thể được tính toán từ trạng thái tài liệu ban đầu, các cập nhật đã nhận, bộ đệm cập nhật và cập nhật đang chờ.

Lưu ý rằng các thao tác trong cả bộ đệm cập nhật cục bộ và bộ đệm cập nhật đang chờ có thể được biến đổi tùy thuộc vào nội dung của các cập nhật đã nhận từ server. Đó là trách nhiệm của client để:

- Theo dõi trạng thái của các cập nhật cục bộ – gửi chúng đến server và chuyển chúng sang bộ đệm cập nhật đã gửi khi phù hợp.
- Sau khi các cập nhật đã gửi được xác nhận, chuyển các cập nhật đã gửi sang log cập nhật.
- Nhận cập nhật từ server và biến đổi bất kỳ cập nhật cục bộ nào có liên quan.
- Kết hợp trạng thái tài liệu ban đầu với log cập nhật để tính toán trạng thái tài liệu mới nhất và hiển thị nó.

Server chứa thông tin sau:

- **Hàng đợi cập nhật đang chờ**: Danh sách tất cả các thay đổi (thao tác) nhận được từ client chưa được xử lý.
- **Log phiên bản**: Danh sách các thay đổi đã xử lý cung cấp lịch sử hoàn chỉnh của tài liệu.
- **Trạng thái tài liệu**: Trạng thái hiện tại của tài liệu tính đến thay đổi cuối cùng đã xử lý. Giá trị này có thể được suy ra bằng cách phát lại tất cả các thay đổi từ đầu nhưng được tính toán và cache để có thể được gửi ngay lập tức cho client mới tham gia phiên. Nó được tính toán lại bất cứ khi nào một thay đổi mới được xử lý.

Trách nhiệm của server là:

- Gửi cho client trạng thái mới nhất của tài liệu khi họ tham gia phiên chỉnh sửa.
- Biến đổi cập nhật của client nếu chúng được thực hiện ban đầu trên các phiên bản lỗi thời.
- Phát sóng cập nhật cho các client khác.

**Nguồn**: What's different about the new Google Docs: Making collaboration fast

Hãy xem qua một ví dụ thực tế về cách server làm việc với client để cho phép chỉnh sửa cộng tác thời gian thực bằng operational transformations.

**Ví dụ thực tế**: Alice, Bob và server bắt đầu với một tài liệu trống

1. Alice gõ "Hello" và thao tác chèn được thêm vào "Cập nhật cục bộ" của cô ấy. Alice thấy "Hello" ngay lập tức trong bản sao tài liệu của cô ấy.
2. Việc chèn "Hello" của Alice được gửi đến server và chuyển từ "Cập nhật cục bộ" sang "Cập nhật đã gửi".
3. Server nhận yêu cầu và thêm thao tác chèn của Alice vào hàng đợi "Cập nhật đang chờ" của nó.
4. Đồng thời, Alice gõ các ký tự " world". Việc chèn này được thêm vào "Cập nhật cục bộ" nhưng sẽ không được gửi đến server cho đến khi "Cập nhật đã gửi" trống.
5. Server xử lý việc chèn đầu tiên của Alice và cập nhật trạng thái tài liệu của nó. Sau đó, nó gửi xác nhận cho Alice.
6. Alice xóa thao tác đó khỏi "Cập nhật đã gửi" và cập nhật số phiên bản mới nhất của cô ấy thành 1.
7. Server phát sóng việc chèn của Alice cho Bob và Bob áp dụng thao tác vào bản sao tài liệu của mình và cập nhật số phiên bản mới nhất của mình thành 1.
8. Việc chèn thứ hai của Alice " world" bây giờ có thể được xử lý. Thao tác được gửi đến server và chuyển từ "Cập nhật cục bộ" sang "Cập nhật đã gửi".
9. Server nhận yêu cầu thứ hai của Alice và thêm thao tác của cô ấy vào hàng đợi "Cập nhật đang chờ" của nó.
10. Đồng thời, Bob chèn ký tự "!" vào cuối "Hello".
11. Việc chèn "!" của Bob được gửi đến server và thêm vào hàng đợi "Cập nhật đang chờ" của server. Bob chuyển thao tác từ "Cập nhật cục bộ" sang "Cập nhật đã gửi".
12. Server xử lý việc chèn thứ hai của Alice trước và gửi xác nhận cho Alice.
13. Alice xóa thao tác đó khỏi "Cập nhật đã gửi" và cập nhật số phiên bản mới nhất của cô ấy thành 2.
14. Server phát sóng việc chèn của Alice cho Bob. Tuy nhiên, Bob có cập nhật chưa commit, vì vậy anh ấy cần biến đổi chúng chống lại cập nhật của Alice. Việc chèn "!" của Bob được biến đổi đến vị trí thứ 11 để nhường chỗ cho " world" của Alice. Bob cập nhật số phiên bản mới nhất của mình thành 2.
15. Server xử lý việc chèn của Bob tiếp theo. Nó thấy rằng thao tác của Bob được thực hiện trên phiên bản 1, không tính cho việc chèn thứ hai của Alice. Do đó, server biến đổi việc chèn "!" của Bob đến vị trí thứ 11 để nhường chỗ cho " world" của Alice. Sự dịch chuyển này giống hệt với phép biến đổi mà client của Bob đã thực hiện khi nó lần đầu nhận việc chèn " world" của Alice.
16. Server xử lý việc chèn đã biến đổi của Bob và gửi xác nhận cho Bob. Bob xóa thao tác đó khỏi "Cập nhật đã gửi" và cập nhật số phiên bản mới nhất của mình thành 3.
17. Server phát sóng việc chèn của Bob cho Alice. Nó đã được biến đổi, vì vậy Alice có thể đơn giản áp dụng thao tác và cập nhật số phiên bản mới nhất của cô ấy thành 3.

Alice, Bob và server đều kết thúc với cùng một phiên bản tài liệu.

**Lưu ý**: Log cập nhật của Alice và Bob không được hiển thị trong các sơ đồ, nhưng chúng phản ánh log phiên bản của server.

## Cơ chế truyền tải

Các cách tiếp cận cộng tác được thảo luận cho đến nay không hạn chế hoặc quy định bất kỳ cơ chế truyền tải nào. Tuy nhiên, có một số yêu cầu mà cơ chế truyền tải được chọn cần phải đáp ứng:

- **Hai chiều**: Server cần có khả năng khởi tạo việc gửi dữ liệu đến client peer bất cứ khi nào nhận được cập nhật từ client.
- **Độ trễ thấp**: Mặc dù chỉnh sửa của người dùng được thực hiện cục bộ trước và xuất hiện tức thời, và payload cập nhật nhỏ, nhưng cơ chế truyền tải có độ trễ thấp sẽ giúp người dùng nhận cập nhật từ peer và lưu thay đổi thường xuyên hơn, giảm khả năng mất dữ liệu do sự cố.
- **Có thứ tự**: Server giả định rằng các cập nhật được phát sóng cho client sẽ được nhận theo thứ tự chúng được gửi vì các phép biến đổi được thực hiện với giả định rằng các thao tác được thực hiện theo thứ tự. Do đó, cơ chế truyền tải cần đảm bảo rằng các thông báo được gửi theo thứ tự khi phát sóng.

Mặc dù độ trễ phần lớn được xác định bởi tốc độ và độ tin cậy của kết nối mạng, giao thức cũng đóng một phần. Một số cách tiếp cận truyền tải là persistent và do đó hiệu quả hơn vì không cần bắt tay và khởi tạo lặp lại. Các cách tiếp cận có thể:

- **Long polling**: Trong long polling, client gửi yêu cầu đến server, và server giữ kết nối mở cho đến khi có dữ liệu mới. Một khi dữ liệu được gửi, client ngay lập tức mở lại kết nối để chờ cập nhật tiếp theo.
- **WebSockets**: WebSockets cung cấp kênh giao tiếp song công đầy đủ qua một kết nối persistent, sống lâu dài. Một khi kết nối WebSocket được thiết lập giữa client và server, server có thể đẩy cập nhật đến client khi chúng xảy ra. Lý tưởng cho các kịch bản nơi cả client và server cần liên tục trao đổi dữ liệu, như trong các ứng dụng chat, game nhiều người chơi hoặc công cụ chỉnh sửa cộng tác.
- **Server-sent events (SSE)**: SSE là một tiêu chuẩn cho phép server đẩy cập nhật sự kiện dựa trên văn bản đến client qua HTTP. Không giống WebSockets, SSE là một chiều (server-to-client) và phù hợp hơn cho các kịch bản một chiều nơi chỉ server cần đẩy dữ liệu đến client. Đối với giao tiếp client-to-server, có thể sử dụng yêu cầu HTTP tiêu chuẩn. SSE phù hợp cho các ứng dụng nơi cập nhật không thường xuyên hoặc dữ liệu chủ yếu được gửi từ server đến client.

**Phân tích**

**Độ tin cậy**: Độ tin cậy là mối quan tâm lớn nhất ở đây – làm thế nào chúng ta đảm bảo rằng các thông báo được gửi từ server được đảm bảo nhận được bởi client? Kết nối có thể không ổn định nếu người dùng đang di chuyển hoặc ở quán cà phê. Kết nối persistent có thể ngắt kết nối và yêu cầu kết nối lại. Khi client đang kết nối, kết nối lại hoặc ngoại tuyến, nó có thể bỏ lỡ các thông báo đã xảy ra trên server nhưng không thể đến được client.

Vấn đề này đặc biệt quan trọng trong long polling. Mặc dù long polling cố gắng bắt chước cập nhật thời gian thực, có thể có độ trễ giữa khi dữ liệu mới có sẵn trên server và khi nó được nhận bởi client. Độ trễ này xảy ra vì server cần chờ một yêu cầu long polling hiện có trả về trước khi client có thể nhận dữ liệu mới. Kết nối lại được tích hợp sẵn vào cách long polling hoạt động, vì vậy có cửa sổ lớn hơn để cập nhật server bị bỏ lỡ.

**Thứ tự**: Không có cơ chế truyền tải nào được đề cập đảm bảo việc phân phối thông báo theo thứ tự. Giao tiếp client-to-server được đảm bảo nhờ thứ tự thông báo ở cấp client bằng cách thực thi chỉ một yêu cầu in-flight tại một thời điểm. Thứ tự giao tiếp server-to-client được yêu cầu bởi giao thức giao tiếp nhưng không được tích hợp vào nó. Trong SSE, nếu kết nối bị ngắt, nó tự động được thử lại nhưng đó không phải trường hợp của các phương pháp khác.

Nhìn chung, WebSockets là lựa chọn tốt nhất của cơ chế truyền tải cho chỉnh sửa cộng tác do các thuộc tính độ trễ thấp và giao tiếp hai chiều của nó. WebSockets được sử dụng rộng rãi bởi nhiều ứng dụng cấp production cho cập nhật thời gian thực. Mặc dù WebSockets không đảm bảo thứ tự thông báo, khoảng trống đó có thể được lấp đầy bằng logic tùy chỉnh trong lớp ứng dụng thông qua các thư viện như Socket.io.

Cũng có thể sử dụng SSE. Chúng ta có thể sử dụng SSE để nhận cập nhật từ peer và yêu cầu HTTP thông thường để gửi thông báo, nhưng có thể gây nhầm lẫn khi sử dụng hai cơ chế truyền tải khác nhau cho chỉnh sửa cộng tác.

Long polling không khả thi vì có các công nghệ hiện đại hơn khắc phục những thiếu sót của nó.

## Tóm tắt phương pháp tiếp cận tổng thể

Hãy tóm tắt các lĩnh vực chính của phương pháp tiếp cận tổng thể.

- **Payload yêu cầu hiệu quả**: Chỉ loại thao tác và thông tin cần thiết được gửi và nhận trong quá trình cập nhật, dẫn đến yêu cầu nhỏ và hiệu quả. Kích thước payload không bị ảnh hưởng bởi độ dài của tài liệu.
- **Kiến trúc mạng client-server**: Mô hình client-server được chọn nơi người tham gia kết nối với server trung tâm. Có server trung tâm đơn giản hóa giao thức cộng tác dễ hiểu và triển khai hơn vì client chỉ phải tập trung vào đồng bộ hóa với server và không phải các client khác. Server có thể xử lý tất cả client theo cùng một cách.
- **Kiểm soát đồng thời qua version-detection**: Mô hình version-detection là lý tưởng nhất nơi mỗi client giữ một bản sao của tài liệu và thay đổi được truyền đến peer càng sớm càng tốt. Tài liệu không bao giờ bị khóa và mọi người dùng có thể lạc quan thực hiện thay đổi cục bộ mà không cần chờ xác nhận từ server. Tốc độ và độ tin cậy của kết nối mạng không giới hạn tốc độ người dùng có thể gõ. Xung đột phiên bản có thể được giải quyết bằng cách biến đổi thao tác (OT) hoặc xử lý bằng cấu trúc dữ liệu đặc biệt (CRDTs).
- **Giải quyết xung đột qua OT**: OT được chọn do độ trưởng thành của nó và OT có nguồn gốc từ chỉnh sửa tài liệu. Mỗi thao tác cung cấp đủ thông tin để hợp nhất cập nhật. Google Docs cũng đã gắn bó với công nghệ OT qua nhiều năm và vẫn đang sử dụng OT cho đến ngày nay.
- **Lưu trữ tài liệu dưới dạng log phiên bản**: Tài liệu được lưu trữ dưới dạng log chỉ thêm vào các thao tác/thay đổi, cho phép lịch sử phiên bản và tính toán hiệu quả sự khác biệt giữa trạng thái client và trạng thái server.
- **Lịch trình cập nhật**: Mỗi client duy trì bộ đệm "cập nhật cục bộ" và "cập nhật đã gửi", đảm bảo rằng sẽ chỉ có một yêu cầu mạng in-flight tại bất kỳ thời điểm nào.
- **Độ chi tiết thao tác**: Độ chi tiết thao tác được quyết định ở cấp độ ý định và các hành động gõ liên tục được hợp nhất.
- **WebSockets cho truyền tải**: WebSockets có độ trễ thấp và hai chiều phù hợp cho giao tiếp server-to-client. Vấn đề thông báo không theo thứ tự có thể được giải quyết bằng logic tùy chỉnh trong lớp ứng dụng.

Chúng tôi khuyên bạn nên kiểm tra trực quan hóa tương tác này của OT với server trung tâm, nó thực sự giúp hiểu giao thức cộng tác.

Bây giờ chúng ta đã thảo luận về các tùy chọn khác nhau và quyết định phương pháp tiếp cận, chúng ta có thể tổ chức lại và trình bày chúng bằng các phần khung RADIO.

## Kiến trúc / Thiết kế cấp cao

Kiến trúc cấp cao đã được đề cập chi tiết ở trên. Tóm lại, kiến trúc client-server là phù hợp nhất với các yêu cầu:

- Server trung tâm nơi tất cả client giao tiếp. Client không giao tiếp trực tiếp với nhau.
- Server giữ nguồn sự thật dưới dạng log phiên bản, cho phép tính toán trạng thái tài liệu mới nhất.
- Client đồng bộ với server càng sớm càng tốt.

### Trách nhiệm thành phần

Chúng ta sẽ tập trung vào các thành phần chính của trình soạn thảo cộng tác.

- **UI**: Hiển thị tài liệu và gửi sự kiện đến lõi trình soạn thảo văn bản phong phú.
- **Lõi trình soạn thảo văn bản phong phú**: Giữ trạng thái/mô hình tài liệu, tương tự như lõi của thiết kế hệ thống trình soạn thảo văn bản phong phú. Phản hồi sự kiện người dùng bằng cách thao tác trạng thái tài liệu cơ bản, điều này kích hoạt sự kiện DOM. Cung cấp API để sửa đổi trạng thái tài liệu từ bên ngoài.
- **Động cơ đồng bộ**: Mô-đun chịu trách nhiệm đồng bộ cập nhật cục bộ với server, nhận cập nhật từ server (biến đổi thao tác phù hợp) và cập nhật lõi trình soạn thảo. Hầu hết mọi thứ được thảo luận ở trên nằm trong mô-đun này.
  - **Bộ đệm cập nhật cục bộ**: Các thao tác cục bộ chưa được gửi đến server.
  - **Bộ đệm cập nhật đã gửi**: Các thao tác cục bộ đã được gửi đến server nhưng chưa được xác nhận.
  - **Log cập nhật**: Các phiên bản đã được commit như một phần của lịch sử tài liệu.
- **Server**: WebSocket server có thể nhận và đẩy cập nhật đến client.
  - **Cập nhật đang chờ**: Các thao tác từ client chưa được commit.
  - **Log phiên bản**: Các thao tác đã được xử lý và có thể cung cấp lịch sử hoàn chỉnh của tài liệu.

Lõi trình soạn thảo và UI hoàn toàn tách biệt khỏi động cơ đồng bộ và server back-end. Lõi trình soạn thảo cung cấp API cho động cơ đồng bộ để sửa đổi mô hình tài liệu tùy thuộc vào các thao tác đã nhận.

## Mô hình dữ liệu

Trạng thái cốt lõi cần thảo luận ở đây là trạng thái tài liệu. Như trong bài viết thiết kế hệ thống Rich Text Editor, trong lõi trình soạn thảo văn bản phong phú, trạng thái tài liệu được mô hình hóa như một cây.

Tuy nhiên, trong động cơ đồng bộ, tài liệu được lưu trữ dưới dạng trạng thái tài liệu ban đầu + nhiều danh sách (chuỗi) các thao tác (cục bộ, đã gửi, đã nhận). Trạng thái tài liệu mới nhất có thể được xây dựng bằng cách áp dụng các thao tác này lên trạng thái tài liệu ban đầu. Mỗi thao tác đã commit tăng số phiên bản.

| Số phiên bản | Người dùng | Thao tác | Timestamp | Tài liệu |
|--------------|------------|----------|-----------|----------|
| 0 | N/A | N/A | 2024-08-03 10:00 | <EMPTY> |
| 1 | Charlie | INS "Hello" @0 | 2024-08-03 10:05 | "Hello" |
| 2 | Alice | INS " world" @5 | 2024-08-03 10:10 | "Hello world" |
| 3 | Bob | INS "!" @11 | 2024-08-03 10:15 | "Hello world!" |

Khi người dùng mới tham gia phiên hoặc nếu người dùng hiện tại làm mới trang, tài liệu họ khởi tạo là phiên bản mới nhất, được xây dựng từ tất cả các thao tác đã commit trên server; tất cả danh sách thao tác phía client sẽ trống.

Sơ đồ trên minh họa trạng thái của client tham gia ở các thời điểm khác nhau. Alice tham gia phiên khi tài liệu ở phiên bản 1 và chỉ chứa "Hello". Cô ấy thêm " world" vào tài liệu và thấy "Hello world" trên màn hình của cô ấy. Tài liệu của Alice được xây dựng từ trạng thái tài liệu ban đầu là "Hello" và thao tác chèn của cô ấy là " world".

Bob sau đó tham gia phiên ở phiên bản 2 và được khởi tạo trực tiếp với trạng thái tài liệu hiện tại là "Hello world", không có lịch sử thao tác chi tiết.

### Operational transformations ở cấp độ tài liệu

Cho đến nay, các thao tác (và phép biến đổi) chúng ta đã đề cập trong bài viết này được thực hiện ở cấp độ câu trong ngữ cảnh văn bản thuần túy. Tuy nhiên, tài liệu là văn bản phong phú, làm thế nào các phép biến đổi có thể được thực hiện trên tài liệu?

Trong bài viết thiết kế hệ thống Rich Text Editor, chúng ta đã thảo luận về cách cấu trúc dữ liệu cây có thể được sử dụng để biểu diễn tài liệu văn bản phong phú, do đó chúng ta cần OT có thể được sử dụng trên cấu trúc cây. Thảo luận về các kỹ thuật OT nằm ngoài phạm vi của bài viết này, nhưng chúng ta sẽ thảo luận ngắn gọn về cách tiếp cận đại khái.

Một tài liệu văn bản phong phú đầy đủ được biểu diễn như một cây và có hai loại nút – nút phần tử và nút văn bản. Nút phần tử có thể chứa nút con, là các nút phần tử khác hoặc nút văn bản, trong khi nút văn bản là lá và chỉ có thể chứa nội dung văn bản (văn bản thuần túy) và có cờ định dạng. Heading và paragraph là các lớp con của nút phần tử vì chúng có thể chứa nút văn bản con. Ở cấp độ cao, một tài liệu chứa nút gốc với danh sách các phần tử heading, phần tử paragraph, v.v., như các con trực tiếp của nó.

Operational transformations hoạt động tốt trên chuỗi, là cấu trúc giống như danh sách. Các con của nút phần tử cũng ở trong cấu trúc danh sách, thấy sự tương đồng ở đây không?

Hãy xem một số kịch bản tiềm năng khi chỉnh sửa tài liệu:

- **Chèn ký tự trong cùng một câu**: Hãy giả sử câu được chứa trong một nút văn bản duy nhất. Chúng ta đã đề cập khá kỹ các xung đột như vậy ở trên. Việc chèn ở phía sau sẽ phải được biến đổi (offset tăng) để nhường chỗ cho việc chèn ở phía trước.
- **Chèn paragraph cùng lúc**: Hãy giả sử các paragraph này là con trực tiếp của nút gốc tài liệu. Chèn paragraph tương đương với sửa đổi con trực tiếp của nút gốc, một cấu trúc giống như danh sách. Lưu ý rằng chèn ký tự trong cùng một câu cũng là sửa đổi danh sách (của ký tự) nơi thao tác chèn ở phía sau cần được dịch chuyển. Do đó, một phép biến đổi tương tự có thể được sử dụng để giải quyết xung đột cho việc chèn paragraph.
- **Chèn ký tự trong các paragraph khác nhau**: Không có xung đột ở đây vì các nút khác nhau được sửa đổi.

Mô hình ở đây là xung đột sẽ phát sinh khi các nút giống nhau được sửa đổi, điều may mắn là không quá phổ biến trong các tài liệu dài. Kỹ thuật OT có thể được sử dụng để giải quyết xung đột trong danh sách, cho dù chúng là danh sách ký tự (trong câu và paragraph) hay danh sách paragraph (trong nút gốc của tài liệu).

## Định nghĩa giao diện (API)

Chúng ta sẽ tập trung vào các API cốt lõi cần thiết cho việc đồng bộ giữa client và server.

### API Khởi tạo

API này cung cấp cho client thông tin cần thiết để bắt đầu phiên chỉnh sửa cộng tác. Một phản hồi mẫu trông như thế này:

```json
{
  "revision": 145,
  "document": "..." // Định dạng trình soạn thảo văn bản phong phú
}
```

### API Cập nhật/Lưu

API này cho phép gửi cập nhật cục bộ đến server. Vì điều này được thực hiện bằng WebSockets, trường type là cần thiết để phân biệt giữa các yêu cầu. Lưu ý rằng nhiều thao tác được phép trong một yêu cầu cập nhật duy nhất.

**Yêu cầu:**

```json
{
  "type": "UPDATE",
  "requestId": 2,
  "revision": 146,
  "isUndo": false,
  "operations": [
    {
      "type": "INSERT",
      "nodeId": 24,
      "payload": {
        "characters": "Hello",
        "index": 4
      }
    },
    {
      "type": "INSERT",
      "nodeId": 25,
      "payload": {
        "characters": "Bye",
        "index": 2
      }
    }
  ]
}
```

### Callback Xác nhận cập nhật

Server gửi điều này cho client khi xác nhận yêu cầu cập nhật. Khi xác nhận, client có thể chuyển thao tác từ "Cập nhật đã gửi" sang "Log cập nhật".

```json
{
  "type": "ACK",
  "requestIdAcknowledged": 2,
  "requestId": 3,
  "revision": 147
}
```

### Callback Cập nhật peer

Đây là các thông báo do server khởi tạo cho biết một peer đã thực hiện cập nhật.

```json
{
  "type": "PEER_UPDATE",
  "revision": 148,
  "userId": 6543,
  "operations": [
    {
      "type": "INSERT",
      "nodeId": 24,
      "payload": {
        "characters": "Goodbye",
        "index": 8
      }
    },
    {
      "type": "INSERT",
      "nodeId": 25,
      "payload": {
        "characters": " earth",
        "index": 4
      }
    }
  ]
}
```

### Callback Kết nối lại

Khi client ngắt kết nối và cuối cùng kết nối lại, server nên gửi cho nó bất kỳ phiên bản nào mà nó đã bỏ lỡ trong khi client bị ngắt kết nối.

```json
{
  "type": "SYNC",
  "revisions": [
    {
      "revision": 147,
      "userId": 6543,
      "operations": [
        {
          "type": "INSERT",
          "nodeId": 24,
          "payload": {
            "characters": "Goodbye",
            "index": 8
          }
        },
        {
          "type": "INSERT",
          "nodeId": 25,
          "payload": {
            "characters": " earth",
            "index": 4
          }
        }
      ]
    }
  ]
}
```

## Tối ưu hóa và đi sâu

### Lịch sử và phiên bản

Google Docs cho phép người dùng xem lịch sử tài liệu như một danh sách các phiên bản. Bằng cách lưu trữ tài liệu dưới dạng log các thao tác/cập nhật, chúng ta có thể "du hành thời gian" và quay lại trạng thái tài liệu tại bất kỳ thời điểm nào. Mỗi phiên bản tài liệu được xác định bởi một số nguyên dương tăng đơn điệu, được xây dựng từ các thao tác cho đến thời điểm đó.

| Số phiên bản | Người dùng | Thao tác | Timestamp | Trạng thái tài liệu |
|--------------|------------|----------|-----------|---------------------|
| 0 | N/A | N/A | 2024-08-03 10:00 | |
| 1 | Charlie | INS "Hello" @0 | 2024-08-03 10:05 | "Hello" |
| 2 | Alice | INS " world" @5 | 2024-08-03 10:10 | "Hello world" |
| 3 | Bob | INS "!" @11 | 2024-08-03 10:15 | "Hello world!" |
| 4 | Donald | INS " Goodbye" @12 | 2024-08-05 09:00 | "Hello world! Goodbye" |
| 5 | Erin | INS " earth" @20 | 2024-08-05 09:10 | "Hello world! Goodbye earth" |

Mặc dù mọi thay đổi chi tiết được lưu trữ trong cơ sở dữ liệu, việc hiển thị log phiên bản có ý nghĩa hơn, nhóm nhiều phiên bản lại với nhau. Các thay đổi được thực hiện cùng nhau trong một khoảng thời gian ngắn là một phần của cùng một phiên bản:

| Phiên bản | Thời gian | Chỉnh sửa lần cuối bởi |
|-----------|-----------|------------------------|
| 1 | 2024-08-03 10:15 | Charlie, Bob, Alice |
| 2 | 2024-08-05 09:10 | Donald, Erin |

Điều này tương tự như những gì Google Docs hiển thị khi bạn nhấp vào nút "Version History".

### Undo/redo

Undo/redo là một chủ đề khó khăn cho trình soạn thảo văn bản phong phú và thậm chí còn khó khăn hơn khi nó là cộng tác.

Lịch sử undo/redo của người dùng nên ở cấp độ người dùng hay cấp độ tài liệu (tất cả người tham gia chia sẻ cùng một undo/redo)? Hợp lý hơn là chỉ undo hành động của chính bạn vì người dùng khó có thể biết những gì người khác đang làm và muốn undo chúng.

Log phiên bản của tài liệu chỉ thêm vào; chúng ta chỉ có thể thêm, không thể xóa. Đồng thời, việc xóa các thao tác đã commit là phức tạp vì điều đó có thể yêu cầu các client khác undo một số phép biến đổi nhất định. Google Docs triển khai undo bằng cách thêm phủ định của thao tác trước đó như một cập nhật mới. Client có thể lọc "Log cập nhật" của chúng cho các thay đổi được thực hiện bởi chúng và thêm phủ định của các thao tác đó.

Do đó, các thao tác cập nhật cần cờ isUndo để phân biệt giữa thao tác mới vs thao tác undo và lọc chúng ra khi xác định thao tác không-undo cuối cùng của chúng, nếu không người dùng sẽ bị kẹt ở việc undo-ing/redo-ing (undo-ing undo) thao tác gần đây nhất.

| Số phiên bản | Người dùng | Thao tác | Is undo | Tài liệu |
|--------------|------------|----------|---------|----------|
| 4 | Donald | INS " Goodbye" @12 | False | "Hello world! Goodbye" |
| 5 | Erin | INS " earth" @20 | False | "Hello world! Goodbye earth" |
| 6 | Erin | INS "..." @26 | False | "Hello world! Goodbye earth…" |
| 7 | Erin | DEL 3 @29 | True | "Hello world! Goodbye earth" |
| 8 | Erin | DEL 6 @26 | True | "Hello world! Goodbye" |

Log phiên bản ở trên minh họa cách các lần chèn của Erin được undo như các thao tác xóa (phủ định của việc chèn) được thêm vào log phiên bản như phiên bản 7 và 8.

### Độ tin cậy

Độ tin cậy là về đảm bảo rằng các thông báo được gửi từ server được đảm bảo nhận được bởi client, theo thứ tự chúng được gửi. Client có thể ngắt kết nối bất cứ lúc nào, dẫn đến khả năng server gửi thông báo và không được nhận bởi client. Client cũng có thể ở trên kết nối mạng không ổn định và một số thông báo bị mất trong quá trình truyền.

Các thông báo bị mất không phải là vấn đề nếu các thông báo chứa toàn bộ trạng thái tài liệu, nhưng như đã giải thích ở trên, điều đó không hiệu quả. Trong cách tiếp cận của chúng ta, các thông báo chứa các cập nhật chi tiết quan trọng và bỏ lỡ bất kỳ thông báo nào trong số chúng sẽ dẫn đến bản sao tài liệu đi lệch đồng bộ. Client phải nhận tất cả các thao tác peer để hội tụ đến trạng thái tài liệu nhất quán.

Đây là nơi số phiên bản tài liệu trở nên hữu ích, nếu server biết phiên bản tài liệu mà client có, nó có thể sử dụng thông tin đó để tính toán những cập nhật nào đang thiếu trên client.

Ai nên theo dõi số phiên bản tài liệu mới nhất của mỗi client? Rất khó khăn và cũng không có khả năng mở rộng cho server để theo dõi số phiên bản tài liệu của mỗi client. Một cách tiếp cận có khả năng mở rộng liên quan đến việc client duy trì số phiên bản tài liệu mới nhất mà họ có và bao gồm giá trị đó trong yêu cầu server. Bằng cách đó, server có thể tương đối không trạng thái.

Nếu client kết nối lại phiên với phiên bản 5 trong payload và server hiện đang ở phiên bản 8, server biết rằng client đang thiếu phiên bản 6, 7 và 8, và do đó có thể gửi các cập nhật của phiên bản 6, 7 và 8.

Các yêu cầu độ tin cậy khác bao gồm phân phối theo thứ tự, thử lại và xác nhận. WebSockets không bao gồm các tính năng này, vì vậy logic tùy chỉnh phải được thêm vào lớp ứng dụng thông qua các thư viện như Socket.io.

Giao thức cộng tác được phác thảo ở trên có thể xử lý kết nối không ổn định tốt. Miễn là client giữ số phiên bản tài liệu và gửi nó đến server như một phần của payload yêu cầu, server sẽ có thể xác định những cập nhật nào đang thiếu từ client. Mỗi thao tác cập nhật cũng có ID duy nhất được gắn thẻ cho chúng, điều này tạo điều kiện cho việc khử trùng lặp trong trường hợp yêu cầu trùng lặp.

### Chỉnh sửa ngoại tuyến

Tính đến thời điểm viết bài (Tháng 8 2024), Google Docs không hỗ trợ chỉnh sửa ngoại tuyến. Tuy nhiên, chỉnh sửa ngoại tuyến có thể được hỗ trợ tương đối dễ dàng với kiến trúc hiện tại. Khi client phát hiện rằng không có kết nối mạng, người dùng có thể tiếp tục chỉnh sửa, nhưng bất kỳ cập nhật nào vẫn nằm trong "bộ đệm cập nhật cục bộ" và không được gửi đi.

Khi client khôi phục kết nối mạng:

- **Gửi cập nhật cục bộ đến server**: "Cập nhật cục bộ" được gửi đến server và chuyển sang "bộ đệm cập nhật đã gửi".
- **Tải cập nhật từ server**: Client có thể đã bỏ lỡ một số cập nhật trong khi nó ngoại tuyến, server nên đẩy các cập nhật bị thiếu kể từ phiên bản đồng bộ cuối cùng của client.

### Định dạng tài liệu

Có nhiều định dạng tệp được hỗ trợ bởi các trình xử lý văn bản như Google Docs và Microsoft Word. Trong số đó, định dạng .docx (Microsoft Word) và .odt (OpenDocument Text) là phổ biến nhất.

Đặc tả cho định dạng .docx và .odt có sẵn công khai:

- .docx: Word Extensions to the Office Open XML (.docx) File Format
- .odt: OpenDocument technical specification

Mặc dù Google Docs có thể mở các định dạng tệp này, điều đó không có nghĩa là trạng thái tài liệu nội bộ khớp chính xác với chúng. Miễn là trình xử lý văn bản bao gồm các mô-đun để nhập và xuất giữa định dạng bên ngoài và trạng thái nội bộ của nó, phần mềm được tự do sử dụng bất kỳ định dạng nào nội bộ.

Hãy xem ngắn gọn về những gì đi vào các tệp .odt. Các tệp .odt là các tệp OpenDocument Text, một định dạng được sử dụng chủ yếu bởi các ứng dụng xử lý văn bản như LibreOffice Writer và Apache OpenOffice. Chúng tương tự như các tệp .docx được sử dụng bởi Microsoft Word nhưng dựa trên định dạng OpenDocument, một tiêu chuẩn mở cho các loại tệp tài liệu.

Tệp .odt về cơ bản là một kho lưu trữ ZIP chứa một số tệp XML và thư mục, mỗi tệp phục vụ một mục đích cụ thể trong việc lưu trữ nội dung, kiểu, cài đặt và các khía cạnh khác của tài liệu. Dưới đây là ví dụ về các tệp XML chính trong tệp .odt:

- **content.xml**: Đây là tệp cốt lõi chứa nội dung văn bản thực tế của tài liệu cùng với cấu trúc của nó. Nó bao gồm các phần tử như paragraph, table, list và các phần tử tài liệu khác ở định dạng XML.
- **styles.xml**: Tệp này xác định các kiểu được sử dụng trong tài liệu, chẳng hạn như kiểu paragraph, kiểu ký tự, kiểu bảng và bố cục trang. Nó đảm bảo định dạng nhất quán trên tài liệu.
- **meta.xml**: Chứa siêu dữ liệu về tài liệu, chẳng hạn như tiêu đề, tác giả, ngày tạo và sửa đổi, số từ và thông tin mô tả khác.
- **settings.xml**: Lưu trữ các cài đặt khác nhau liên quan đến tài liệu, chẳng hạn như tùy chọn chế độ xem trang, cài đặt máy in và các tùy chọn người dùng khác ảnh hưởng đến cách tài liệu được hiển thị hoặc in.
- **manifest.xml**: Tệp này liệt kê tất cả các tệp chứa trong kho lưu trữ .odt và loại MIME của chúng. Nó phục vụ như một thư mục cho nội dung của kho lưu trữ.

Các tệp XML này làm việc cùng nhau để xác định nội dung, giao diện, siêu dữ liệu và cài đặt của tài liệu, cho phép nó được mở, chỉnh sửa và hiển thị nhất quán trên các phần mềm xử lý văn bản khác nhau hỗ trợ định dạng OpenDocument.

## Tài liệu tham khảo

- What's different about the new Google Docs: Conflict resolution
- Operational Transformations as an algorithm for automatic conflict resolution
- Visualization of OT with a central server
- What's different about the new Google Docs: Making collaboration fast

---

**Lưu ý**: Bài viết này là bản dịch tiếng Việt của bài viết system design về Google Docs từ hệ thống phỏng vấn công nghệ. Bản dịch được thực hiện để hỗ trợ người học tiếng Việt tiếp cận nội dung kỹ thuật dễ dàng hơn.

