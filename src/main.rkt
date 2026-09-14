#lang racket

(require 2htdp/image)
(require 2htdp/universe)
(require racket/set)

;; ==========================================
;; 1. 設定と状態の定義
;; ==========================================
(define GRID-W 10)
(define GRID-H 10)
(define CELL-SIZE 40)

(struct world (grid score selected terrain inventory) #:transparent)

(define (get-direct-neighbors pos)
  (match-define (cons x y) pos)
  (filter (lambda (p) (and (>= (car p) 0) (< (car p) GRID-W)
                           (>= (cdr p) 0) (< (cdr p) GRID-H)))
          (list (cons (- x 1) (- y 1)) (cons x (- y 1)) (cons (+ x 1) (- y 1))
                (cons (- x 1) y)                        (cons (+ x 1) y)
                (cons (- x 1) (+ y 1)) (cons x (+ y 1)) (cons (+ x 1) (+ y 1)))))

;; ==========================================
;; 2. 地形と手札生成（合計80枚固定アルゴリズム）
;; ==========================================
(define (generate-river n)
  (define start (cons (random GRID-W) (random GRID-H)))
  (let loop ([river (set start)] [current start])
    (if (= (set-count river) n)
        river
        (let* ([neighbors (get-direct-neighbors current)]
               [valid (filter (lambda (p) (not (set-member? river p))) neighbors)])
          (if (null? valid)
              (loop river (list-ref (set->list river) (random (set-count river))))
              (let ([next-pos (list-ref valid (random (length valid)))])
                (loop (set-add river next-pos) next-pos)))))))

(define (generate-terrain)
  (define num-river (+ 10 (random 6))) ;; 川10〜15マス
  (define num-mountain (- 20 num-river)) ;; 合計20マスになるように山
  
  (define river-set (generate-river num-river))
  (define terrain-with-river
    (for/fold ([acc (hash)]) ([r (in-set river-set)])
      (hash-set acc r 'River)))
  
  (let loop ([m 0] [t terrain-with-river])
    (if (= m num-mountain)
        t
        (let ([p (cons (random GRID-W) (random GRID-H))])
          (if (hash-has-key? t p)
              (loop m t)
              (loop (add1 m) (hash-set t p 'Mountain)))))))

;; ★改修：合計80枚に厳密に合わせるロジック
(define (generate-inventory)
  ;; 1. 最低限ゲームが成立するベース枚数を設定（計37枚）
  (define base-inv
    (hash 'Subway 2
          'Park 2
          'Road 10
          'Residential 10
          'Commercial 5
          'Industrial 5
          'Office 5))
  
  ;; 2. 残りの43枚（80枚 - 37枚）を、地下鉄以外の6種類にランダムに分配する
  (define types '(Park Road Residential Commercial Industrial Office))
  
  (let loop ([remaining 41] [inv base-inv])
    (if (= remaining 0)
        inv
        (let* ([target-type (list-ref types (random (length types)))]
               [current-count (hash-ref inv target-type)])
          ;; 選ばれた建物の数を+1してループを回す
          (loop (sub1 remaining) (hash-set inv target-type (add1 current-count)))))))

(define (create-initial-world)
  (world (hash) 0 'Residential (generate-terrain) (generate-inventory)))

;; ==========================================
;; 3. ネットワーク探索・スコアロジック
;; ==========================================
(define (get-effective-neighbors grid pos)
  (define direct (list->set (get-direct-neighbors pos)))
  (define pool direct)

  (define r-neighbors
    (for/fold ([acc (set)]) ([p (in-set pool)])
      (if (eq? (hash-ref grid p 'None) 'Road)
          (set-union acc (list->set (get-direct-neighbors p))) acc)))
  (set! pool (set-union pool r-neighbors))

  (define subways-in-pool
    (for/fold ([acc (set)]) ([p (in-set pool)])
      (if (eq? (hash-ref grid p 'None) 'Subway) (set-add acc p) acc)))

  (define all-subways
    (for/fold ([acc '()]) ([(k v) (in-hash grid)])
      (if (eq? v 'Subway) (cons k acc) acc)))

  (define subway-pool (set))
  (unless (set-empty? subways-in-pool)
    (for ([s_b (in-list all-subways)])
      (unless (set-member? subways-in-pool s_b)
        (define s-b-neighbors (list->set (get-direct-neighbors s_b)))
        (set! subway-pool (set-union subway-pool s-b-neighbors))
        (for ([p (in-set s-b-neighbors)])
          (when (eq? (hash-ref grid p 'None) 'Road)
            (set! subway-pool (set-union subway-pool (list->set (get-direct-neighbors p)))))))))

  (define final-pool (set-union pool subway-pool))
  (set-remove final-pool pos))

(define (calculate-cell-score grid pos type)
  (define direct-neighbors (get-direct-neighbors pos))
  (define effective-neighbors (set->list (get-effective-neighbors grid pos)))

  (define (count-direct t) (length (filter (lambda (p) (eq? (hash-ref grid p 'None) t)) direct-neighbors)))
  (define (count-effective t) (length (filter (lambda (p) (eq? (hash-ref grid p 'None) t)) effective-neighbors)))

  (define e-res (count-effective 'Residential))
  (define e-com (count-effective 'Commercial))
  (define e-ind (count-effective 'Industrial))
  (define e-off (count-effective 'Office))
  (define e-park (count-effective 'Park))
  (define e-road (count-effective 'Road))
  (define e-subway (count-effective 'Subway))
  (define d-ind (count-direct 'Industrial)) 

  (match type
    ['Residential
     (define add (+ (* 10 e-res) (* -15 d-ind) (* 5 e-road)))
     (* (+ 10 add) (expt 2 e-com) (expt 2 e-off) (if (> e-park 0) 5 1) (if (> e-subway 0) 10 1))]
    ['Commercial
     (define add (+ (* 5 e-res) (* 5 e-com) (* 10 e-ind) (* 5 e-road)))
     (* (+ 5 add) (expt 2 e-off) (if (> e-subway 0) 10 1))]
    ['Industrial
     (define add (+ (* 10 e-com) (* 10 e-ind) (* 10 e-road)))
     (* (+ 20 add) (expt 2 e-off) (if (> e-subway 0) 10 1))]
    ['Office
     (define add (+ (* 10 e-res) (* 10 e-com) (* 5 e-ind) (* 10 e-off) (* 5 e-road)))
     (* (+ 20 add) (if (> e-subway 0) 10 1))]
    ['Park
     (define add (+ (* 10 e-park) (* 5 e-road)))
     (* (+ 10 add) (if (> e-subway 0) 10 1))]
    ['Road (+ 5 (* 10 e-road))]
    ['Subway 0]
    [_ 0]))

(define (calculate-total-score grid)
  (for/fold ([acc 0]) ([(pos type) (in-hash grid)])
    (+ acc (calculate-cell-score grid pos type))))

;; ==========================================
;; 4. 建物配置
;; ==========================================
(define (place-building w x y)
  (define type (world-selected w))
  (define target-pos (cons x y))
  (define current-grid (world-grid w))
  (define current-type (hash-ref current-grid target-pos 'None))
  (define terrain-type (hash-ref (world-terrain w) target-pos 'None))
  (define inv (world-inventory w))

  (if (or (eq? terrain-type 'Mountain)
          (and (eq? terrain-type 'River) (not (eq? type 'Road)) (not (eq? type 'None))))
      w 
      (if (and (not (eq? type 'None)) (<= (hash-ref inv type 0) 0))
          w 
          (let* ([inv-after-remove (if (not (eq? current-type 'None))
                                       (hash-set inv current-type (add1 (hash-ref inv current-type 0)))
                                       inv)]
                 [new-inv (if (not (eq? type 'None))
                              (hash-set inv-after-remove type (sub1 (hash-ref inv-after-remove type 0)))
                              inv-after-remove)]
                 [new-grid (if (eq? type 'None)
                               (hash-remove current-grid target-pos)
                               (hash-set current-grid target-pos type))]
                 [new-score (calculate-total-score new-grid)])
            (world new-grid new-score type (world-terrain w) new-inv)))))

(define (change-selection w type)
  (world (world-grid w) (world-score w) type (world-terrain w) (world-inventory w)))

;; ==========================================
;; 5. 描画・UIロジック
;; ==========================================
(define (building-color t)
  (match t
    ['Residential "cyan"] ['Commercial "blue"] ['Industrial "orange"]
    ['Office "purple"] ['Park "green"] ['Road "gray"] ['Subway "black"] [_ "white"]))

(define (draw-grid w)
  (define grid (world-grid w))
  (define terrain (world-terrain w))
  (define bg (empty-scene (* GRID-W CELL-SIZE) (* GRID-H CELL-SIZE)))
  
  (for/fold ([img bg]) ([x (in-range GRID-W)])
    (for/fold ([img2 img]) ([y (in-range GRID-H)])
      (define p (cons x y))
      (define t (hash-ref grid p 'None))
      (define ter (hash-ref terrain p 'None))
      
      (define ter-color (match ter ['River "deepskyblue"] ['Mountain "saddlebrown"] [_ "white"]))
      
      (define cell
        (if (eq? t 'None)
            (overlay (rectangle (- CELL-SIZE 2) (- CELL-SIZE 2) "solid" ter-color)
                     (rectangle CELL-SIZE CELL-SIZE "outline" "black"))
            (overlay (rectangle (- CELL-SIZE 12) (- CELL-SIZE 12) "solid" (building-color t))
                     (rectangle (- CELL-SIZE 2) (- CELL-SIZE 2) "solid" ter-color)
                     (rectangle CELL-SIZE CELL-SIZE "outline" "black"))))
      (place-image cell (+ (* x CELL-SIZE) (/ CELL-SIZE 2)) (+ (* y CELL-SIZE) (/ CELL-SIZE 2)) img2))))

(define (draw-world w)
  (define inv (world-inventory w))
  ;; 手札の合計枚数を計算
  (define total-inv (for/fold ([sum 0]) ([(k v) (in-hash inv)]) (+ sum v)))
  
  (above
   (draw-grid w)
   (rectangle (* GRID-W CELL-SIZE) 10 "solid" "transparent")
   (text (string-append "SCORE: " (number->string (world-score w))) 26 "black")
   ;; UIに残り手札の総枚数を表示
   (text (string-append "Selected: " (symbol->string (world-selected w)) " (Total Remaining: " (number->string total-inv) "/80)") 16 "dimgray")
   (text (string-append "Res:" (number->string (hash-ref inv 'Residential 0)) 
                        " Com:" (number->string (hash-ref inv 'Commercial 0))
                        " Ind:" (number->string (hash-ref inv 'Industrial 0))
                        " Off:" (number->string (hash-ref inv 'Office 0))) 14 "blue")
   (text (string-append "Park:" (number->string (hash-ref inv 'Park 0))
                        " Road:" (number->string (hash-ref inv 'Road 0))
                        " Subway:" (number->string (hash-ref inv 'Subway 0))) 14 "blue")
   (text "1:Res 2:Com 3:Ind 4:Off 5:Park 6:Road 7:Subway 0:Delete" 12 "gray")
   (text "Press 'R' to Restart Map & Hand" 12 "red")))

;; ==========================================
;; 6. イベントハンドラ
;; ==========================================
(define (handle-mouse w x y event)
  (if (string=? event "button-down")
      (let ([grid-x (quotient x CELL-SIZE)]
            [grid-y (quotient y CELL-SIZE)])
        (if (and (< grid-x GRID-W) (< grid-y GRID-H))
            (place-building w grid-x grid-y)
            w))
      w))

(define (handle-key w key)
  (match key
    ["1" (change-selection w 'Residential)] ["2" (change-selection w 'Commercial)]
    ["3" (change-selection w 'Industrial)] ["4" (change-selection w 'Office)]
    ["5" (change-selection w 'Park)] ["6" (change-selection w 'Road)]
    ["7" (change-selection w 'Subway)] ["0" (change-selection w 'None)]
    ["r" (create-initial-world)] 
    [_ w]))

(big-bang (create-initial-world)
  [to-draw draw-world]
  [on-mouse handle-mouse]
  [on-key handle-key])