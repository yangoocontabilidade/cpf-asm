;; cpf-asm: validação de CPF em WebAssembly (formato de texto).
;;
;; Exporta a memória e três funções, que recebem o texto já gravado na memória:
;;
;;   verificar(texto, tamanho) -> i32
;;       0 válido, 1 tamanho ou formato inválido, 2 caractere inválido,
;;       3 sequência de dígitos repetidos, 4 dígito verificador incorreto.
;;   validar(texto, tamanho) -> i32
;;       1 válido, 0 inválido.
;;   calcular_dv(base, tamanho) -> i32
;;       dígitos verificadores da base de 9 dígitos (0 a 99), ou o código de erro negativo.
;;
;; O texto é aceito só com dígitos ("52998224725") ou com a máscara completa
;; ("529.982.247-25"); a base, com 9 dígitos ou com a máscara "529.982.247". As funções só
;; leem os bytes de texto a texto + tamanho - 1, depois de conferir o tamanho, e não escrevem
;; na memória.

(module
  (memory (export "memoria") 1)

  ;; Lê os dígitos do texto empacotados em grupos de 4 bits, o primeiro nos bits mais altos.
  ;; Devolve -1 para tamanho inválido e -2 para caractere inválido.
  (func $ler_digitos (param $texto i32) (param $tamanho i32) (param $quantidade i32) (result i64)
    (local $posicao i32)
    (local $lidos i32)
    (local $digito i32)
    (local $digitos i64)
    (if (i32.ne (local.get $tamanho) (local.get $quantidade))
      (then
        ;; Com máscara: 9 dígitos + 2 pontos, ou 11 dígitos + 2 pontos + hífen.
        (if (i32.ne (local.get $tamanho)
                    (i32.add (local.get $quantidade)
                             (select (i32.const 3) (i32.const 2) (i32.eq (local.get $quantidade) (i32.const 11)))))
          (then (return (i64.const -1))))
        (if (i32.ne (i32.load8_u offset=3 (local.get $texto)) (i32.const 46))
          (then (return (i64.const -2))))
        (if (i32.ne (i32.load8_u offset=7 (local.get $texto)) (i32.const 46))
          (then (return (i64.const -2))))
        (if (i32.eq (local.get $quantidade) (i32.const 11))
          (then
            (if (i32.ne (i32.load8_u offset=11 (local.get $texto)) (i32.const 45))
              (then (return (i64.const -2))))))))
    ;; Qualquer byte que não seja dígito fica fora da contagem. Como os separadores já foram
    ;; conferidos, a contagem só fecha com a quantidade esperada se não houver outro caractere.
    (block $fim
      (loop $laco
        (br_if $fim (i32.ge_u (local.get $posicao) (local.get $tamanho)))
        (local.set $digito
          (i32.sub (i32.load8_u (i32.add (local.get $texto) (local.get $posicao))) (i32.const 48)))
        (if (i32.le_u (local.get $digito) (i32.const 9))
          (then
            (local.set $digitos
              (i64.or (i64.shl (local.get $digitos) (i64.const 4)) (i64.extend_i32_u (local.get $digito))))
            (local.set $lidos (i32.add (local.get $lidos) (i32.const 1)))))
        (local.set $posicao (i32.add (local.get $posicao) (i32.const 1)))
        (br $laco)))
    (if (i32.ne (local.get $lidos) (local.get $quantidade))
      (then (return (i64.const -2))))
    (local.get $digitos))

  ;; Os dígitos empacotados são todos iguais: o último dígito vezes a repetição de uns.
  (func $repetidos (param $digitos i64) (param $repeticao i64) (result i32)
    (i64.eq (local.get $digitos)
            (i64.mul (i64.and (local.get $digitos) (i64.const 0xF)) (local.get $repeticao))))

  ;; Dígito empacotado no deslocamento informado.
  (func $digito (param $digitos i64) (param $deslocamento i64) (result i32)
    (i32.wrap_i64 (i64.and (i64.shr_u (local.get $digitos) (local.get $deslocamento)) (i64.const 0xF))))

  ;; Soma ponderada de $termos dígitos a partir do deslocamento $deslocamento, com pesos
  ;; decrescentes a partir de $peso.
  (func $somar (param $digitos i64) (param $deslocamento i64) (param $peso i32) (param $termos i32) (result i32)
    (local $soma i32)
    (block $fim
      (loop $laco
        (br_if $fim (i32.eqz (local.get $termos)))
        (local.set $soma
          (i32.add (local.get $soma)
                   (i32.mul (call $digito (local.get $digitos) (local.get $deslocamento)) (local.get $peso))))
        (local.set $deslocamento (i64.sub (local.get $deslocamento) (i64.const 4)))
        (local.set $peso (i32.sub (local.get $peso) (i32.const 1)))
        (local.set $termos (i32.sub (local.get $termos) (i32.const 1)))
        (br $laco)))
    (local.get $soma))

  ;; Dígito verificador da soma: resto de (soma * 10) por 11, com o resto 10 valendo 0.
  (func $digito_verificador (param $soma i32) (result i32)
    (i32.rem_u (i32.rem_u (i32.mul (local.get $soma) (i32.const 10)) (i32.const 11)) (i32.const 10)))

  (func $verificar (export "verificar") (param $texto i32) (param $tamanho i32) (result i32)
    (local $digitos i64)
    (local.set $digitos (call $ler_digitos (local.get $texto) (local.get $tamanho) (i32.const 11)))
    (if (i64.lt_s (local.get $digitos) (i64.const 0))
      (then (return (i32.wrap_i64 (i64.sub (i64.const 0) (local.get $digitos))))))
    (if (call $repetidos (local.get $digitos) (i64.const 0x11111111111))
      (then (return (i32.const 3))))
    ;; Primeiro verificador: nove dígitos, pesos 10 a 2. Segundo: dez dígitos, pesos 11 a 2.
    (if (i32.ne (call $digito_verificador (call $somar (local.get $digitos) (i64.const 40) (i32.const 10) (i32.const 9)))
                (call $digito (local.get $digitos) (i64.const 4)))
      (then (return (i32.const 4))))
    (if (i32.ne (call $digito_verificador (call $somar (local.get $digitos) (i64.const 40) (i32.const 11) (i32.const 10)))
                (call $digito (local.get $digitos) (i64.const 0)))
      (then (return (i32.const 4))))
    (i32.const 0))

  (func (export "validar") (param $texto i32) (param $tamanho i32) (result i32)
    (i32.eqz (call $verificar (local.get $texto) (local.get $tamanho))))

  (func (export "calcular_dv") (param $base i32) (param $tamanho i32) (result i32)
    (local $digitos i64)
    (local $primeiro i32)
    (local.set $digitos (call $ler_digitos (local.get $base) (local.get $tamanho) (i32.const 9)))
    (if (i64.lt_s (local.get $digitos) (i64.const 0))
      (then (return (i32.wrap_i64 (local.get $digitos)))))
    (if (call $repetidos (local.get $digitos) (i64.const 0x111111111))
      (then (return (i32.const -3))))
    (local.set $primeiro
      (call $digito_verificador (call $somar (local.get $digitos) (i64.const 32) (i32.const 10) (i32.const 9))))
    ;; O primeiro verificador entra na segunda soma com peso 2.
    (i32.add
      (i32.mul (local.get $primeiro) (i32.const 10))
      (call $digito_verificador
        (i32.add (call $somar (local.get $digitos) (i64.const 32) (i32.const 11) (i32.const 9))
                 (i32.shl (local.get $primeiro) (i32.const 1)))))))
